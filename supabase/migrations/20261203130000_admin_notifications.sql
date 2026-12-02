-- =============================================================================
-- EverAfter · 14 · Administration and notifications (Phase 7)
--
--   1. Admin roles: `admin` (full) and `support` (read + reports). Checked in
--      the database on every admin function, never trusted from the client.
--   2. Admin reads: platform overview (test data excluded from money figures)
--      and parameterised searches (no filter strings built from user input).
--   3. Admin decisions: suspend/restore users and wedding pages, review
--      reports, manage categories — each change and its admin_actions record
--      are written in the same transaction.
--   4. Email delivery log: one row per (template, dedupe key), so a duplicate
--      webhook or a retried job never sends the same email twice.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Roles
-- -----------------------------------------------------------------------------

create function private.has_admin_role(p_roles text[] default array['admin', 'support'])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users a
    join public.profiles p on p.id = a.user_id
    where a.user_id = (select auth.uid())
      and a.role = any (p_roles)
      and p.status = 'active'
  );
$$;

revoke all on function private.has_admin_role(text[]) from public;
grant execute on function private.has_admin_role(text[]) to authenticated, service_role;

create function private.require_admin_role(p_roles text[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_admin_role(p_roles) then
    raise exception 'Administrator access required' using errcode = 'insufficient_privilege';
  end if;
end;
$$;

revoke all on function private.require_admin_role(text[]) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Admin reads
-- -----------------------------------------------------------------------------

-- Platform overview. Money and payment counts exclude simulated/test rows.
create function public.admin_overview()
returns table (
  total_users integer,
  suspended_users integer,
  total_weddings integer,
  published_weddings integer,
  suspended_weddings integer,
  verified_volume bigint,
  refunded_volume bigint,
  verified_contributions integer,
  pending_payments integer,
  failed_payments integer,
  flagged_contributions integer,
  active_reservations integer,
  open_reports integer,
  failed_webhooks integer,
  failed_emails integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_admin_role(array['admin', 'support']);
  return query select
    (select count(*) from public.profiles)::integer,
    (select count(*) from public.profiles where status = 'suspended')::integer,
    (select count(*) from public.weddings)::integer,
    (select count(*) from public.weddings where status = 'published' and is_public and suspended_at is null)::integer,
    (select count(*) from public.weddings where suspended_at is not null)::integer,
    (select coalesce(sum(amount - refunded_amount), 0) from public.contributions
      where status in ('paid', 'partially_refunded') and not is_test)::bigint,
    (select coalesce(sum(refunded_amount), 0) from public.contributions where not is_test)::bigint,
    (select count(*) from public.contributions where status in ('paid', 'partially_refunded') and not is_test)::integer,
    (select count(*) from public.payments where status in ('created', 'authorized') and not is_test)::integer,
    (select count(*) from public.payments where status = 'failed' and not is_test)::integer,
    (select count(*) from public.contributions where flagged_reason is not null)::integer,
    (select count(*) from public.gift_reservations
      where status = 'purchased' or (status = 'reserved' and expires_at > now()))::integer,
    (select count(*) from public.reports where status in ('open', 'reviewing'))::integer,
    (select count(*) from public.payment_events where status = 'failed')::integer,
    (select count(*) from public.email_deliveries where status = 'failed')::integer;
end;
$$;

-- Escapes LIKE wildcards in user input.
create function private.like_pattern(p_query text)
returns text
language sql
immutable
set search_path = ''
as $$
  select '%' || replace(replace(replace(coalesce(trim(p_query), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

create function public.admin_search_users(p_query text, p_status text, p_limit integer, p_offset integer)
returns table (
  id uuid,
  full_name text,
  email text,
  status text,
  suspended_at timestamptz,
  suspension_reason text,
  created_at timestamptz,
  wedding_count integer,
  admin_role text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.require_admin_role(array['admin', 'support']);
  return query
    select
      p.id, p.full_name, p.email, p.status, p.suspended_at, p.suspension_reason, p.created_at,
      (select count(*) from public.wedding_members m where m.user_id = p.id)::integer,
      a.role,
      count(*) over ()
    from public.profiles p
    left join public.admin_users a on a.user_id = p.id
    where (coalesce(trim(p_query), '') = ''
           or p.email ilike private.like_pattern(p_query)
           or p.full_name ilike private.like_pattern(p_query)
           or p.id::text = trim(p_query))
      and (p_status is null or p.status = p_status)
    order by p.created_at desc
    limit least(greatest(coalesce(p_limit, 25), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create function public.admin_search_weddings(p_query text, p_filter text, p_limit integer, p_offset integer)
returns table (
  id uuid,
  slug text,
  title text,
  partner_one_name text,
  partner_two_name text,
  status text,
  is_public boolean,
  suspended_at timestamptz,
  suspension_reason text,
  owner_id uuid,
  owner_email text,
  city text,
  wedding_date date,
  created_at timestamptz,
  item_count integer,
  verified_volume bigint,
  open_reports integer,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.require_admin_role(array['admin', 'support']);
  return query
    select
      w.id, w.slug, w.title, w.partner_one_name, w.partner_two_name, w.status, w.is_public,
      w.suspended_at, w.suspension_reason, w.owner_id, o.email, w.city, w.wedding_date, w.created_at,
      (select count(*) from public.wishlist_items i where i.wedding_id = w.id and i.status <> 'archived')::integer,
      (select coalesce(sum(c.amount - c.refunded_amount), 0) from public.contributions c
        where c.wedding_id = w.id and c.status in ('paid', 'partially_refunded') and not c.is_test)::bigint,
      (select count(*) from public.reports r where r.wedding_id = w.id and r.status in ('open', 'reviewing'))::integer,
      count(*) over ()
    from public.weddings w
    join public.profiles o on o.id = w.owner_id
    where (coalesce(trim(p_query), '') = ''
           or w.slug ilike private.like_pattern(p_query)
           or w.title ilike private.like_pattern(p_query)
           or w.partner_one_name ilike private.like_pattern(p_query)
           or w.partner_two_name ilike private.like_pattern(p_query)
           or o.email ilike private.like_pattern(p_query)
           or w.id::text = trim(p_query))
      and (p_filter is null
           or (p_filter = 'published' and w.status = 'published' and w.is_public and w.suspended_at is null)
           or (p_filter = 'draft' and w.status = 'draft')
           or (p_filter = 'suspended' and w.suspended_at is not null))
    order by w.created_at desc
    limit least(greatest(coalesce(p_limit, 25), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Payments with their contribution. Search by provider order / payment / refund id, contribution id
-- or guest email (exact, case-insensitive).
create function public.admin_search_payments(
  p_query text,
  p_status text,
  p_include_test boolean,
  p_limit integer,
  p_offset integer
)
returns table (
  payment_id uuid,
  provider text,
  provider_order_id text,
  provider_payment_id text,
  payment_status text,
  amount bigint,
  method text,
  failure_reason text,
  is_test boolean,
  created_at timestamptz,
  captured_at timestamptz,
  contribution_id uuid,
  contribution_status text,
  refunded_amount bigint,
  flagged_reason text,
  guest_name text,
  guest_email text,
  item_title text,
  wedding_id uuid,
  wedding_slug text,
  refund_count integer,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_query text := nullif(trim(coalesce(p_query, '')), '');
begin
  perform private.require_admin_role(array['admin', 'support']);
  return query
    select
      p.id, p.provider, p.provider_order_id, p.provider_payment_id, p.status, p.amount, p.method,
      p.failure_reason, p.is_test, p.created_at, p.captured_at,
      c.id, c.status, c.refunded_amount, c.flagged_reason, c.guest_name, c.guest_email,
      i.title, w.id, w.slug,
      (select count(*) from public.refunds r where r.payment_id = p.id)::integer,
      count(*) over ()
    from public.payments p
    join public.contributions c on c.id = p.contribution_id
    join public.wishlist_items i on i.id = c.wishlist_item_id
    join public.weddings w on w.id = c.wedding_id
    where (v_query is null
           or p.provider_order_id = v_query
           or p.provider_payment_id = v_query
           or c.id::text = v_query
           or p.id::text = v_query
           or lower(c.guest_email) = lower(v_query)
           or exists (select 1 from public.refunds r where r.payment_id = p.id and r.provider_refund_id = v_query))
      and (p_status is null
           or (p_status = 'flagged' and c.flagged_reason is not null)
           or p.status = p_status)
      and (coalesce(p_include_test, false) or not p.is_test)
    order by p.created_at desc
    limit least(greatest(coalesce(p_limit, 25), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Admin decisions (each one logged in the same transaction)
-- -----------------------------------------------------------------------------

create function public.admin_set_user_suspension(p_user_id uuid, p_suspend boolean, p_reason text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  perform private.require_admin_role(array['admin']);
  if p_user_id = (select auth.uid()) then
    return 'not_allowed';
  end if;
  if p_suspend and coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'A reason is required to suspend an account' using errcode = 'invalid_parameter_value';
  end if;

  select status into v_status from public.profiles where id = p_user_id for update;
  if not found then
    return 'not_found';
  end if;
  if (p_suspend and v_status = 'suspended') or (not p_suspend and v_status = 'active') then
    return 'duplicate';
  end if;

  update public.profiles
     set status = case when p_suspend then 'suspended' else 'active' end,
         suspended_at = case when p_suspend then now() end,
         suspension_reason = case when p_suspend then left(trim(p_reason), 1000) end
   where id = p_user_id;

  insert into public.admin_actions (admin_id, action, target_type, target_id, reason)
  values ((select auth.uid()), case when p_suspend then 'user.suspend' else 'user.restore' end, 'user',
          p_user_id, nullif(left(trim(coalesce(p_reason, '')), 1000), ''));
  return 'applied';
end;
$$;

create function public.admin_set_wedding_suspension(p_wedding_id uuid, p_suspend boolean, p_reason text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_suspended timestamptz;
begin
  perform private.require_admin_role(array['admin']);
  if p_suspend and coalesce(char_length(trim(p_reason)), 0) < 3 then
    raise exception 'A reason is required to suspend a wedding page' using errcode = 'invalid_parameter_value';
  end if;

  select suspended_at into v_suspended from public.weddings where id = p_wedding_id for update;
  if not found then
    return 'not_found';
  end if;
  if (p_suspend and v_suspended is not null) or (not p_suspend and v_suspended is null) then
    return 'duplicate';
  end if;

  update public.weddings
     set suspended_at = case when p_suspend then now() end,
         suspension_reason = case when p_suspend then left(trim(p_reason), 1000) end
   where id = p_wedding_id;

  insert into public.admin_actions (admin_id, action, target_type, target_id, reason)
  values ((select auth.uid()), case when p_suspend then 'wedding.suspend' else 'wedding.restore' end, 'wedding',
          p_wedding_id, nullif(left(trim(coalesce(p_reason, '')), 1000), ''));
  return 'applied';
end;
$$;

create function public.admin_review_report(p_report_id uuid, p_status text, p_notes text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_wedding uuid;
begin
  perform private.require_admin_role(array['admin', 'support']);
  if p_status not in ('reviewing', 'actioned', 'dismissed') then
    raise exception 'Unsupported report status %', p_status using errcode = 'invalid_parameter_value';
  end if;
  if p_status in ('actioned', 'dismissed') and coalesce(char_length(trim(p_notes)), 0) < 3 then
    raise exception 'Record what was decided' using errcode = 'invalid_parameter_value';
  end if;

  update public.reports
     set status = p_status,
         reviewed_by = (select auth.uid()),
         reviewed_at = now(),
         resolution_notes = nullif(left(trim(coalesce(p_notes, '')), 2000), '')
   where id = p_report_id
  returning wedding_id into v_wedding;
  if not found then
    return 'not_found';
  end if;

  insert into public.admin_actions (admin_id, action, target_type, target_id, reason, metadata)
  values ((select auth.uid()), 'report.' || p_status, 'report', p_report_id,
          nullif(left(trim(coalesce(p_notes, '')), 1000), ''),
          jsonb_build_object('wedding_id', v_wedding));
  return 'applied';
end;
$$;

-- Creates (p_id null) or updates a wishlist category.
create function public.admin_save_category(
  p_id uuid,
  p_slug text,
  p_name text,
  p_sort_order integer,
  p_is_active boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.require_admin_role(array['admin']);
  if p_id is null then
    insert into public.wishlist_categories (slug, name, sort_order, is_active)
    values (lower(trim(p_slug)), trim(p_name), coalesce(p_sort_order, 0), coalesce(p_is_active, true))
    returning id into v_id;
  else
    update public.wishlist_categories
       set name = trim(p_name),
           sort_order = coalesce(p_sort_order, sort_order),
           is_active = coalesce(p_is_active, is_active)
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Unknown category' using errcode = 'no_data_found';
    end if;
  end if;

  insert into public.admin_actions (admin_id, action, target_type, target_id, metadata)
  values ((select auth.uid()), case when p_id is null then 'category.create' else 'category.update' end,
          'category', v_id,
          jsonb_build_object('name', trim(p_name), 'sort_order', p_sort_order, 'is_active', p_is_active));
  return v_id;
end;
$$;

-- Server-side logging for admin operations that also call external services (refunds, reconciliation).
-- The server verifies the admin with the DAL first and passes their id.
create function public.log_admin_action(
  p_admin_id uuid,
  p_action text,
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_metadata jsonb
)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  insert into public.admin_actions (admin_id, action, target_type, target_id, reason, metadata)
  values (p_admin_id, left(p_action, 80), p_target_type, p_target_id,
          nullif(left(trim(coalesce(p_reason, '')), 1000), ''), coalesce(p_metadata, '{}'::jsonb));
$$;

-- In-app notifications are de-duplicated the same way, so retrying a notification (e.g. after an
-- email failure) never shows the couple the same message twice.
alter table public.notifications
  add column dedupe_key text check (dedupe_key is null or char_length(dedupe_key) <= 200),
  add constraint notifications_recipient_dedupe_unique unique (recipient_id, dedupe_key);

-- -----------------------------------------------------------------------------
-- 4. Email delivery log
-- -----------------------------------------------------------------------------

create table public.email_deliveries (
  id uuid primary key default gen_random_uuid(),
  template text not null check (char_length(template) between 1 and 60),
  -- Prevents duplicate sends, e.g. "contribution-receipt:<contribution id>".
  dedupe_key text not null check (char_length(dedupe_key) between 1 and 200),
  recipient_email text not null check (private.is_plausible_email(recipient_email)),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  provider_message_id text check (provider_message_id is null or char_length(provider_message_id) <= 200),
  error text check (error is null or char_length(error) <= 1000),
  attempts integer not null default 0 check (attempts >= 0),
  related_wedding_id uuid references public.weddings (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  constraint email_deliveries_dedupe_unique unique (template, dedupe_key)
);

comment on table public.email_deliveries is
  'Transactional email log. Contains recipient addresses: administrators and the service role only.';

create index email_deliveries_status_idx on public.email_deliveries (status, created_at desc);

create trigger email_deliveries_set_updated_at
  before update on public.email_deliveries
  for each row execute function private.set_updated_at();

alter table public.email_deliveries enable row level security;
revoke all on public.email_deliveries from anon, authenticated;
grant all on public.email_deliveries to service_role;
grant select on public.email_deliveries to authenticated;

create policy email_deliveries_select_admin on public.email_deliveries
  for select to authenticated using ((select private.is_admin()));

/*
  Claims the right to send one email. Returns the delivery id when this caller should send it, or null
  when it was already sent (or is being sent right now by another request). Failed or stale pending
  deliveries can be retried, up to 5 attempts.
*/
create function public.claim_email_delivery(
  p_template text,
  p_dedupe_key text,
  p_recipient text,
  p_wedding_id uuid
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.email_deliveries (template, dedupe_key, recipient_email, related_wedding_id, attempts)
  values (p_template, p_dedupe_key, lower(trim(p_recipient)), p_wedding_id, 1)
  on conflict (template, dedupe_key) do nothing
  returning id into v_id;
  if v_id is not null then
    return v_id;
  end if;

  update public.email_deliveries
     set attempts = attempts + 1, status = 'pending', error = null
   where template = p_template
     and dedupe_key = p_dedupe_key
     and attempts < 5
     and (status = 'failed' or (status = 'pending' and updated_at < now() - interval '10 minutes'))
  returning id into v_id;
  return v_id;
end;
$$;

create function public.finish_email_delivery(p_id uuid, p_status text, p_message_id text, p_error text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_status not in ('sent', 'failed', 'skipped') then
    raise exception 'Unsupported delivery status %', p_status using errcode = 'invalid_parameter_value';
  end if;
  update public.email_deliveries
     set status = p_status,
         provider_message_id = left(p_message_id, 200),
         error = left(p_error, 1000),
         sent_at = case when p_status = 'sent' then now() else sent_at end
   where id = p_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Reports from guests (server-side, rate-limited) need the target to be a live page.
-- -----------------------------------------------------------------------------

create function public.submit_wedding_report(
  p_slug text,
  p_reason text,
  p_description text,
  p_reporter_email text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_wedding uuid;
  v_id uuid;
begin
  select w.id into v_wedding
  from public.weddings w
  where w.slug = lower(trim(p_slug));
  -- Reports are accepted for live pages only (others are not visible to the public anyway).
  if v_wedding is null or not private.is_wedding_publicly_visible(v_wedding) then
    return null;
  end if;

  insert into public.reports (wedding_id, reporter_email, reason, description)
  values (
    v_wedding,
    nullif(lower(trim(coalesce(p_reporter_email, ''))), ''),
    p_reason,
    nullif(left(trim(coalesce(p_description, '')), 2000), '')
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

revoke all on function
  public.admin_overview(),
  public.admin_search_users(text, text, integer, integer),
  public.admin_search_weddings(text, text, integer, integer),
  public.admin_search_payments(text, text, boolean, integer, integer),
  public.admin_set_user_suspension(uuid, boolean, text),
  public.admin_set_wedding_suspension(uuid, boolean, text),
  public.admin_review_report(uuid, text, text),
  public.admin_save_category(uuid, text, text, integer, boolean),
  public.log_admin_action(uuid, text, text, uuid, text, jsonb),
  public.claim_email_delivery(text, text, text, uuid),
  public.finish_email_delivery(uuid, text, text, text),
  public.submit_wedding_report(text, text, text, text),
  private.like_pattern(text)
from public, anon;

-- Admin functions check the caller's role themselves; signed-in non-admins get "insufficient privilege".
grant execute on function
  public.admin_overview(),
  public.admin_search_users(text, text, integer, integer),
  public.admin_search_weddings(text, text, integer, integer),
  public.admin_search_payments(text, text, boolean, integer, integer),
  public.admin_set_user_suspension(uuid, boolean, text),
  public.admin_set_wedding_suspension(uuid, boolean, text),
  public.admin_review_report(uuid, text, text),
  public.admin_save_category(uuid, text, text, integer, boolean)
to authenticated;

revoke all on function
  public.log_admin_action(uuid, text, text, uuid, text, jsonb),
  public.claim_email_delivery(text, text, text, uuid),
  public.finish_email_delivery(uuid, text, text, text),
  public.submit_wedding_report(text, text, text, text)
from authenticated;

grant execute on function
  public.log_admin_action(uuid, text, text, uuid, text, jsonb),
  public.claim_email_delivery(text, text, text, uuid),
  public.finish_email_delivery(uuid, text, text, text),
  public.submit_wedding_report(text, text, text, text)
to service_role;

revoke all on function private.like_pattern(text) from authenticated;
