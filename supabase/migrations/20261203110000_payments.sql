-- =============================================================================
-- EverAfter · 12 · Payments (Phase 5)
--
-- Every money movement happens inside one of these functions, in one
-- transaction, with the rows involved locked. They are executable only by the
-- service role (server code that has already validated input, rate-limited the
-- caller and — for provider events — verified the provider's signature).
--
--   create_pending_contribution  item checks, limits and the overfunding guard under a row lock
--   attach_payment_order         links a provider order to a pending contribution
--   record_payment_update        authorized / captured / failed — idempotent, legal transitions only
--   record_refund                refund ledger; totals recomputed from processed refunds
--   record_payment_event         webhook receipt, idempotent on (provider, provider_event_id)
--   finish_payment_event         processed / ignored / failed
--   get_contribution_receipt     the guest's own receipt (needs the secret token from their link)
--   get_contribution_status      status only, no personal data (polling)
--   get_payments_to_reconcile    stuck checkouts for the reconciliation job
--
-- Audit: payment status changes are written to payment_status_history by the
-- existing trigger, tagged with the source (checkout_verify / webhook /
-- reconcile / admin) and the provider event id set below with set_config().
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Columns
-- -----------------------------------------------------------------------------

alter table public.contributions
  -- SHA-256 (hex) of a 32-byte random token held only by the guest (receipt / checkout links).
  add column access_token_hash text check (access_token_hash is null or access_token_hash ~ '^[0-9a-f]{64}$'),
  -- Set when a verified payment needs a human look, e.g. a late capture that overfunded a dream.
  add column flagged_reason text check (flagged_reason is null or char_length(flagged_reason) <= 200);

create unique index contributions_access_token_hash_unique
  on public.contributions (access_token_hash) where access_token_hash is not null;
create index contributions_flagged_idx on public.contributions (created_at desc) where flagged_reason is not null;

create index payments_reconcile_idx on public.payments (created_at)
  where status in ('created', 'authorized');

-- Couples read their contributions, but never the receipt-token hash.
revoke select on public.contributions from authenticated;
grant select (
  id, wishlist_item_id, wedding_id, guest_name, guest_email, amount, message, is_anonymous, status,
  refunded_amount, is_test, expires_at, paid_at, created_at, updated_at, flagged_reason
) on public.contributions to authenticated;

-- -----------------------------------------------------------------------------
-- Helpers
-- -----------------------------------------------------------------------------

create function private.set_payment_audit_context(p_source text, p_event_id text)
returns void
language sql
volatile
set search_path = ''
as $$
  select
    set_config('everafter.status_source', p_source, true),
    set_config('everafter.provider_event_id', coalesce(p_event_id, ''), true);
$$;

-- -----------------------------------------------------------------------------
-- create_pending_contribution
-- -----------------------------------------------------------------------------

/*
  Creates a pending contribution, or explains why it cannot. The id is chosen by the server, because
  the guest's receipt token is derived from it (src/lib/security/tokens.ts).
    outcome: created | item_unavailable | closed | fully_funded | anonymous_not_allowed
             | amount_too_low | amount_too_high | would_overfund
    min_amount / max_amount: the limits that applied (so the guest can be offered a valid amount)
  The item row is locked for the duration of the transaction, so two guests cannot both take the last
  rupees of a dream; live pending checkouts count against the target until they expire (30 minutes).
*/
create function public.create_pending_contribution(
  p_contribution_id uuid,
  p_item_id uuid,
  p_amount bigint,
  p_guest_name text,
  p_guest_email text,
  p_message text,
  p_is_anonymous boolean,
  p_access_token_hash text,
  p_is_test boolean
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
    id, wishlist_item_id, guest_name, guest_email, amount, message, is_anonymous, status, is_test,
    access_token_hash, expires_at
  ) values (
    coalesce(p_contribution_id, gen_random_uuid()),
    p_item_id,
    trim(p_guest_name),
    lower(trim(p_guest_email)),
    p_amount,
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
-- attach_payment_order
-- -----------------------------------------------------------------------------

-- Records the provider order for a pending contribution. Idempotent per (provider, order).
create function public.attach_payment_order(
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
  values (p_contribution_id, p_provider, p_order_id, v_contribution.amount, 'INR', 'created',
          coalesce(p_is_test, false) or p_provider = 'test')
  returning id into v_payment_id;

  return v_payment_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- record_payment_update
-- -----------------------------------------------------------------------------

/*
  Applies a provider-confirmed payment state to our records. Safe to call any number of times with
  the same input (duplicate webhooks, checkout verification and reconciliation racing each other).

  p_status: authorized | captured | failed
  p_source: checkout_verify | webhook | reconcile | admin

  outcome:
    applied          state changed
    duplicate        already in that state (no change)
    stale            an older event arrived after a newer state (e.g. "failed" after "captured")
    unknown_order    no payment for that provider order
    amount_mismatch  the provider amount differs from ours — nothing is changed; needs review
  newly_paid is true only for the call that moved the contribution to "paid" (send thank-you emails once).
*/
create function public.record_payment_update(
  p_provider text,
  p_order_id text,
  p_payment_id text,
  p_status text,
  p_amount bigint,
  p_method text,
  p_failure_reason text,
  p_source text,
  p_event_id text
)
returns table (
  outcome text,
  contribution_id uuid,
  wedding_id uuid,
  contribution_status text,
  newly_paid boolean,
  flagged_reason text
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
  v_item public.wishlist_items%rowtype;
  v_newly_paid boolean := false;
  v_flag text;
  v_verified_others bigint;
begin
  if p_status not in ('authorized', 'captured', 'failed') then
    raise exception 'Unsupported payment status %', p_status using errcode = 'invalid_parameter_value';
  end if;
  if p_source not in ('checkout_verify', 'webhook', 'reconcile', 'admin') then
    raise exception 'Unsupported source %', p_source using errcode = 'invalid_parameter_value';
  end if;

  select * into v_payment
  from public.payments
  where provider = p_provider and provider_order_id = p_order_id
  for update;
  if not found then
    return query select 'unknown_order'::text, null::uuid, null::uuid, null::text, false, null::text;
    return;
  end if;

  select * into v_contribution from public.contributions where id = v_payment.contribution_id for update;

  if p_amount is not null and p_amount <> v_payment.amount then
    return query select 'amount_mismatch'::text, v_contribution.id, v_contribution.wedding_id,
      v_contribution.status, false, v_contribution.flagged_reason;
    return;
  end if;

  perform private.set_payment_audit_context(p_source, p_event_id);

  if p_status = 'captured' then
    if v_payment.status in ('captured', 'partially_refunded', 'refunded') then
      return query select 'duplicate'::text, v_contribution.id, v_contribution.wedding_id,
        v_contribution.status, false, v_contribution.flagged_reason;
      return;
    end if;

    update public.payments
       set status = 'captured',
           provider_payment_id = coalesce(p_payment_id, provider_payment_id),
           method = coalesce(left(p_method, 40), method),
           failure_reason = null,
           captured_at = now()
     where id = v_payment.id;

    if v_contribution.status in ('pending', 'failed', 'expired') then
      -- A real capture is never discarded, even after the checkout window closed. If it now takes a
      -- dream past its target (overfunding not allowed), the contribution is flagged for review.
      select * into v_item from public.wishlist_items where id = v_contribution.wishlist_item_id for update;
      if not v_item.allow_overfunding then
        select coalesce(sum(c.amount - c.refunded_amount), 0) into v_verified_others
        from public.contributions c
        where c.wishlist_item_id = v_item.id
          and c.id <> v_contribution.id
          and c.status in ('paid', 'partially_refunded');
        if v_verified_others + v_contribution.amount > coalesce(v_item.target_amount, v_item.product_price) then
          v_flag := 'overfunded';
        end if;
      end if;

      update public.contributions
         set status = 'paid',
             paid_at = now(),
             flagged_reason = coalesce(v_flag, flagged_reason)
       where id = v_contribution.id
      returning * into v_contribution;
      v_newly_paid := true;
    end if;

  elsif p_status = 'authorized' then
    if v_payment.status not in ('created', 'failed') then
      return query select
        case when v_payment.status = 'authorized' then 'duplicate' else 'stale' end,
        v_contribution.id, v_contribution.wedding_id, v_contribution.status, false, v_contribution.flagged_reason;
      return;
    end if;

    update public.payments
       set status = 'authorized',
           provider_payment_id = coalesce(p_payment_id, provider_payment_id),
           method = coalesce(left(p_method, 40), method),
           failure_reason = null
     where id = v_payment.id;

    -- A new attempt after a failure brings the contribution back to "in progress".
    if v_contribution.status = 'failed' then
      update public.contributions set status = 'pending' where id = v_contribution.id
      returning * into v_contribution;
    end if;

  else -- failed
    if v_payment.status in ('captured', 'partially_refunded', 'refunded') then
      return query select 'stale'::text, v_contribution.id, v_contribution.wedding_id,
        v_contribution.status, false, v_contribution.flagged_reason;
      return;
    end if;
    if v_payment.status = 'failed' then
      return query select 'duplicate'::text, v_contribution.id, v_contribution.wedding_id,
        v_contribution.status, false, v_contribution.flagged_reason;
      return;
    end if;

    update public.payments
       set status = 'failed',
           failure_reason = left(coalesce(nullif(trim(p_failure_reason), ''), 'Payment failed'), 500),
           method = coalesce(left(p_method, 40), method)
     where id = v_payment.id;

    if v_contribution.status = 'pending' then
      update public.contributions set status = 'failed' where id = v_contribution.id
      returning * into v_contribution;
    end if;
  end if;

  return query select 'applied'::text, v_contribution.id, v_contribution.wedding_id,
    v_contribution.status, v_newly_paid, v_contribution.flagged_reason;
end;
$$;

-- -----------------------------------------------------------------------------
-- record_refund
-- -----------------------------------------------------------------------------

/*
  Adds or updates a refund in the ledger and recomputes the contribution from processed refunds.
  Payment and contribution amounts are never edited. Idempotent per provider refund id.

  p_status: pending | processed | failed
  outcome: applied | duplicate | unknown_payment | not_refundable | exceeds_payment
*/
create function public.record_refund(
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

  update public.contributions
     set refunded_amount = v_total,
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
-- Webhook events
-- -----------------------------------------------------------------------------

/*
  Durable, idempotent receipt of a provider event. is_new = false means this event id was seen before;
  callers skip events already processed or ignored and safely re-run ones that previously failed.
*/
create function public.record_payment_event(
  p_provider text,
  p_event_id text,
  p_event_type text,
  p_payload jsonb
)
returns table (id uuid, is_new boolean, status text)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_id uuid;
begin
  insert into public.payment_events (provider, provider_event_id, event_type, payload)
  values (p_provider, p_event_id, left(p_event_type, 80), coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, provider_event_id) do nothing
  returning payment_events.id into v_id;

  if v_id is not null then
    return query select v_id, true, 'received'::text;
    return;
  end if;

  return query
    select e.id, false, e.status
    from public.payment_events e
    where e.provider = p_provider and e.provider_event_id = p_event_id;
end;
$$;

create function public.finish_payment_event(p_id uuid, p_status text, p_error text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_status not in ('processed', 'ignored', 'failed') then
    raise exception 'Unsupported event status %', p_status using errcode = 'invalid_parameter_value';
  end if;
  update public.payment_events
     set status = p_status,
         error = left(p_error, 2000),
         processed_at = now()
   where id = p_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Guest-facing reads
-- -----------------------------------------------------------------------------

-- The guest's own receipt. Requires the hash of the secret token from their checkout link.
create function public.get_contribution_receipt(p_contribution_id uuid, p_token_hash text)
returns table (
  id uuid,
  status text,
  amount bigint,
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
    c.id, c.status, c.amount, c.refunded_amount, c.guest_name, c.message, c.is_anonymous, c.is_test,
    c.expires_at, c.paid_at, c.created_at,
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

-- Status only (for polling). Contribution ids are random UUIDs; nothing personal is returned.
create function public.get_contribution_status(p_contribution_id uuid)
returns table (status text, is_test boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.status, c.is_test from public.contributions c where c.id = p_contribution_id;
$$;

-- Checkouts that may be stuck (webhook missed or delayed): reconciled against the provider API.
create function public.get_payments_to_reconcile(p_min_age_seconds integer, p_limit integer)
returns table (
  payment_id uuid,
  contribution_id uuid,
  provider text,
  provider_order_id text,
  status text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.contribution_id, p.provider, p.provider_order_id, p.status, p.created_at
  from public.payments p
  join public.contributions c on c.id = p.contribution_id
  where p.status in ('created', 'authorized')
    and p.provider <> 'test'
    and p.created_at < now() - make_interval(secs => greatest(coalesce(p_min_age_seconds, 600), 60))
    and p.created_at > now() - interval '3 days'
    and c.status in ('pending', 'expired', 'failed')
  order by p.created_at
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
$$;

-- -----------------------------------------------------------------------------
-- Grants: money movement is server-only (service role).
-- -----------------------------------------------------------------------------

revoke all on function private.set_payment_audit_context(text, text) from public, anon, authenticated;

revoke all on function
  public.create_pending_contribution(uuid, uuid, bigint, text, text, text, boolean, text, boolean),
  public.attach_payment_order(uuid, text, text, boolean),
  public.record_payment_update(text, text, text, text, bigint, text, text, text, text),
  public.record_refund(text, text, text, bigint, text, text, uuid, text, text),
  public.record_payment_event(text, text, text, jsonb),
  public.finish_payment_event(uuid, text, text),
  public.get_contribution_receipt(uuid, text),
  public.get_contribution_status(uuid),
  public.get_payments_to_reconcile(integer, integer)
from public, anon, authenticated;

grant execute on function
  public.create_pending_contribution(uuid, uuid, bigint, text, text, text, boolean, text, boolean),
  public.attach_payment_order(uuid, text, text, boolean),
  public.record_payment_update(text, text, text, text, bigint, text, text, text, text),
  public.record_refund(text, text, text, bigint, text, text, uuid, text, text),
  public.record_payment_event(text, text, text, jsonb),
  public.finish_payment_event(uuid, text, text),
  public.get_contribution_receipt(uuid, text),
  public.get_contribution_status(uuid),
  public.get_payments_to_reconcile(integer, integer)
to service_role;
