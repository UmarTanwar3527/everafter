-- =============================================================================
-- EverAfter · 18 · Guest convenience fee
--
-- Guests pay a small convenience fee on top of their gift, so the couple receives the full amount
-- and EverAfter does not absorb the payment provider's charges.
--
--   contributions.amount      the gift — what the couple receives and what counts towards targets
--   contributions.fee_amount  the guest's convenience fee (immutable, like amount)
--   payments.amount           what the guest is charged: amount + fee_amount
--
-- Refunds stay in payment terms (up to amount + fee). They are applied to the gift first, so
-- contributions.refunded_amount never exceeds the gift and funding totals stay correct.
-- The fee is computed by the server (src/features/contributions/fees.ts); the database only bounds it.
-- =============================================================================

alter table public.contributions
  add column fee_amount bigint not null default 0,
  add constraint contributions_fee_bounds check (fee_amount >= 0 and fee_amount <= amount);

create function private.prevent_fee_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fee_amount is distinct from old.fee_amount then
    raise exception 'The fee of a contribution is immutable' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger contributions_fee_immutable
  before update of fee_amount on public.contributions
  for each row execute function private.prevent_fee_change();

-- -----------------------------------------------------------------------------
-- create_pending_contribution: now records the fee (new trailing parameter, default 0)
-- -----------------------------------------------------------------------------

drop function public.create_pending_contribution(uuid, uuid, bigint, text, text, text, boolean, text, boolean);

create function public.create_pending_contribution(
  p_contribution_id uuid,
  p_item_id uuid,
  p_amount bigint,
  p_guest_name text,
  p_guest_email text,
  p_message text,
  p_is_anonymous boolean,
  p_access_token_hash text,
  p_is_test boolean,
  p_fee_amount bigint default 0
)
returns table (
  outcome text,
  contribution_id uuid,
  wedding_id uuid,
  expires_at timestamptz,
  min_amount bigint,
  max_amount bigint
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_item public.wishlist_items%rowtype;
  v_wedding public.weddings%rowtype;
  v_capacity record;
  v_id uuid;
  v_expires timestamptz;
begin
  if p_amount is null or p_amount <= 0 then
    return query select 'amount_too_low'::text, null::uuid, null::uuid, null::timestamptz, null::bigint, null::bigint;
    return;
  end if;

  if p_fee_amount is null or p_fee_amount < 0 or p_fee_amount > p_amount then
    raise exception 'Invalid convenience fee' using errcode = 'invalid_parameter_value';
  end if;

  -- Serialise contributions to this item.
  select * into v_item from public.wishlist_items where id = p_item_id for update;
  if not found then
    return query select 'item_unavailable'::text, null::uuid, null::uuid, null::timestamptz, null::bigint, null::bigint;
    return;
  end if;

  select * into v_capacity from private.contribution_capacity(p_item_id);
  if not v_capacity.accepts then
    return query select v_capacity.reason, null::uuid, v_capacity.wedding_id, null::timestamptz,
      null::bigint, null::bigint;
    return;
  end if;

  select * into v_wedding from public.weddings where id = v_item.wedding_id;

  if p_is_anonymous and not v_wedding.allow_anonymous then
    return query select 'anonymous_not_allowed'::text, null::uuid, v_wedding.id, null::timestamptz,
      v_capacity.min_amount, v_capacity.max_amount;
    return;
  end if;

  if p_amount < v_capacity.min_amount then
    return query select 'amount_too_low'::text, null::uuid, v_wedding.id, null::timestamptz,
      v_capacity.min_amount, v_capacity.max_amount;
    return;
  end if;

  if p_amount > v_capacity.max_amount then
    return query select
      case when v_capacity.remaining is not null and v_capacity.max_amount = v_capacity.remaining
             and v_capacity.remaining < v_wedding.max_contribution
        then 'would_overfund' else 'amount_too_high' end,
      null::uuid, v_wedding.id, null::timestamptz, v_capacity.min_amount, v_capacity.max_amount;
    return;
  end if;

  insert into public.contributions (
    id, wishlist_item_id, guest_name, guest_email, amount, fee_amount, message, is_anonymous, status,
    is_test, access_token_hash, expires_at
  ) values (
    coalesce(p_contribution_id, gen_random_uuid()),
    p_item_id,
    trim(p_guest_name),
    lower(trim(p_guest_email)),
    p_amount,
    p_fee_amount,
    nullif(trim(coalesce(p_message, '')), ''),
    coalesce(p_is_anonymous, false),
    'pending',
    coalesce(p_is_test, false),
    p_access_token_hash,
    now() + interval '30 minutes'
  )
  returning id, contributions.expires_at into v_id, v_expires;

  return query select 'created'::text, v_id, v_wedding.id, v_expires, v_capacity.min_amount, v_capacity.max_amount;
end;
$$;

-- -----------------------------------------------------------------------------
-- attach_payment_order: the order is for the gift plus the fee
-- -----------------------------------------------------------------------------

create or replace function public.attach_payment_order(
  p_contribution_id uuid,
  p_provider text,
  p_order_id text,
  p_is_test boolean
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_contribution public.contributions%rowtype;
  v_payment_id uuid;
begin
  select * into v_contribution from public.contributions where id = p_contribution_id for update;
  if not found then
    raise exception 'Unknown contribution' using errcode = 'no_data_found';
  end if;

  select p.id into v_payment_id
  from public.payments p
  where p.provider = p_provider and p.provider_order_id = p_order_id;
  if found then
    return v_payment_id;
  end if;

  if v_contribution.status <> 'pending' then
    raise exception 'Only pending contributions can be sent to checkout' using errcode = 'invalid_parameter_value';
  end if;

  perform private.set_payment_audit_context('system', null);
  insert into public.payments (contribution_id, provider, provider_order_id, amount, currency, status, is_test)
  values (p_contribution_id, p_provider, p_order_id, v_contribution.amount + v_contribution.fee_amount, 'INR',
          'created', coalesce(p_is_test, false) or p_provider = 'test')
  returning id into v_payment_id;

  return v_payment_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- record_refund: refunds are applied to the gift first (refunded_amount <= amount)
-- -----------------------------------------------------------------------------

create or replace function public.record_refund(
  p_provider text,
  p_provider_payment_id text,
  p_provider_refund_id text,
  p_amount bigint,
  p_status text,
  p_reason text,
  p_initiated_by uuid,
  p_source text,
  p_event_id text
)
returns table (
  outcome text,
  contribution_id uuid,
  wedding_id uuid,
  refund_id uuid,
  refunded_total bigint,
  contribution_status text
)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_payment public.payments%rowtype;
  v_contribution public.contributions%rowtype;
  v_refund public.refunds%rowtype;
  v_total bigint;
  v_reserved bigint;
begin
  if p_status not in ('pending', 'processed', 'failed') then
    raise exception 'Unsupported refund status %', p_status using errcode = 'invalid_parameter_value';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Refund amount must be positive' using errcode = 'invalid_parameter_value';
  end if;

  select * into v_payment
  from public.payments
  where provider = p_provider and provider_payment_id = p_provider_payment_id
  for update;
  if not found then
    return query select 'unknown_payment'::text, null::uuid, null::uuid, null::uuid, null::bigint, null::text;
    return;
  end if;

  select * into v_contribution from public.contributions where id = v_payment.contribution_id for update;
  if v_payment.status not in ('captured', 'partially_refunded', 'refunded') then
    return query select 'not_refundable'::text, v_contribution.id, v_contribution.wedding_id, null::uuid,
      v_contribution.refunded_amount, v_contribution.status;
    return;
  end if;

  perform private.set_payment_audit_context(p_source, p_event_id);

  if p_provider_refund_id is not null then
    select * into v_refund from public.refunds where provider_refund_id = p_provider_refund_id for update;
  end if;

  if v_refund.id is null then
    -- New refund: it must fit within what has not already been refunded or requested.
    select coalesce(sum(r.amount), 0) into v_reserved
    from public.refunds r
    where r.payment_id = v_payment.id and r.status in ('pending', 'processed');
    if p_status <> 'failed' and v_reserved + p_amount > v_payment.amount then
      return query select 'exceeds_payment'::text, v_contribution.id, v_contribution.wedding_id, null::uuid,
        v_contribution.refunded_amount, v_contribution.status;
      return;
    end if;

    insert into public.refunds (payment_id, provider_refund_id, amount, status, reason, initiated_by, is_test, processed_at)
    values (
      v_payment.id, p_provider_refund_id, p_amount, p_status, left(p_reason, 500), p_initiated_by,
      v_payment.is_test, case when p_status = 'processed' then now() end
    )
    returning * into v_refund;
  elsif v_refund.status = p_status or v_refund.status in ('processed', 'failed') then
    -- Same state again, or a final state that must not change.
    return query select 'duplicate'::text, v_contribution.id, v_contribution.wedding_id, v_refund.id,
      v_contribution.refunded_amount, v_contribution.status;
    return;
  else
    update public.refunds
       set status = p_status,
           processed_at = case when p_status = 'processed' then now() else processed_at end
     where id = v_refund.id
    returning * into v_refund;
  end if;

  select coalesce(sum(r.amount), 0) into v_total
  from public.refunds r
  where r.payment_id = v_payment.id and r.status = 'processed';

  -- The gift is refunded first; anything beyond it is the guest's fee coming back.
  update public.contributions
     set refunded_amount = least(v_total, amount),
         status = case
           when v_total = 0 then status
           when v_total >= amount then 'refunded'
           else 'partially_refunded'
         end
   where id = v_contribution.id
  returning * into v_contribution;

  update public.payments
     set status = case
       when v_total = 0 then status
       when v_total >= amount then 'refunded'
       else 'partially_refunded'
     end
   where id = v_payment.id;

  return query select 'applied'::text, v_contribution.id, v_contribution.wedding_id, v_refund.id,
    v_total, v_contribution.status;
end;
$$;

-- -----------------------------------------------------------------------------
-- get_contribution_receipt: includes the fee
-- -----------------------------------------------------------------------------

drop function public.get_contribution_receipt(uuid, text);

create function public.get_contribution_receipt(p_contribution_id uuid, p_token_hash text)
returns table (
  id uuid,
  status text,
  amount bigint,
  fee_amount bigint,
  refunded_amount bigint,
  guest_name text,
  message text,
  is_anonymous boolean,
  is_test boolean,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz,
  item_id uuid,
  item_title text,
  item_type text,
  wedding_slug text,
  partner_one_name text,
  partner_two_name text,
  provider text,
  provider_order_id text,
  payment_status text,
  failure_reason text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id, c.status, c.amount, c.fee_amount, c.refunded_amount, c.guest_name, c.message, c.is_anonymous,
    c.is_test, c.expires_at, c.paid_at, c.created_at,
    i.id, i.title, i.item_type,
    w.slug, w.partner_one_name, w.partner_two_name,
    p.provider, p.provider_order_id, p.status, p.failure_reason
  from public.contributions c
  join public.wishlist_items i on i.id = c.wishlist_item_id
  join public.weddings w on w.id = c.wedding_id
  left join lateral (
    select p.provider, p.provider_order_id, p.status, p.failure_reason
    from public.payments p
    where p.contribution_id = c.id
    order by p.created_at desc
    limit 1
  ) p on true
  where c.id = p_contribution_id
    and c.access_token_hash is not null
    and c.access_token_hash = p_token_hash;
$$;

-- -----------------------------------------------------------------------------
-- admin_overview: adds the guest fees collected on verified contributions
-- -----------------------------------------------------------------------------

drop function public.admin_overview();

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
  failed_emails integer,
  fees_collected bigint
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
    (select count(*) from public.email_deliveries where status = 'failed')::integer,
    (select coalesce(sum(fee_amount), 0) from public.contributions
      where status in ('paid', 'partially_refunded') and not is_test)::bigint;
end;
$$;

-- -----------------------------------------------------------------------------
-- Grants (re-created functions start with default privileges)
-- -----------------------------------------------------------------------------

revoke all on function private.prevent_fee_change() from public, anon, authenticated;

revoke all on function
  public.create_pending_contribution(uuid, uuid, bigint, text, text, text, boolean, text, boolean, bigint),
  public.get_contribution_receipt(uuid, text)
from public, anon, authenticated;

grant execute on function
  public.create_pending_contribution(uuid, uuid, bigint, text, text, text, boolean, text, boolean, bigint),
  public.get_contribution_receipt(uuid, text)
to service_role;

revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;
