-- =============================================================================
-- EverAfter · 04 · Contributions, payments, payment events and refunds
--
-- Financial invariants enforced here (docs/PAYMENT_FLOW.md):
--   * all money is bigint paise, > 0
--   * original amounts are immutable; refunds live in their own ledger
--   * financial rows are never deleted (status changes only)
--   * every payment status change is written to payment_status_history
--   * simulated test-adapter rows are flagged is_test
-- Transactional functions (create pending contribution, apply webhook event,
-- record refund) are added in Phase 5 alongside the payment provider code.
-- =============================================================================

create function private.is_plausible_email(p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select char_length(p_email) <= 254 and p_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$';
$$;

-- Denormalised wedding_id is always derived from the wishlist item (never trusted from input).
create function private.set_wedding_id_from_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select i.wedding_id into strict new.wedding_id
  from public.wishlist_items i
  where i.id = new.wishlist_item_id;
  return new;
end;
$$;

create function private.prevent_amount_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.amount is distinct from old.amount then
    raise exception 'The amount of %.% is immutable', tg_table_schema, tg_table_name
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- contributions
-- -----------------------------------------------------------------------------

create table public.contributions (
  id uuid primary key default gen_random_uuid(),
  wishlist_item_id uuid not null references public.wishlist_items (id) on delete restrict,
  wedding_id uuid not null references public.weddings (id) on delete restrict,
  guest_name text not null check (char_length(trim(guest_name)) between 1 and 80),
  guest_email text not null check (private.is_plausible_email(guest_email)),
  amount bigint not null check (amount > 0),
  message text check (message is null or char_length(message) <= 500),
  is_anonymous boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'failed', 'refunded', 'partially_refunded', 'expired')),
  refunded_amount bigint not null default 0,
  is_test boolean not null default false,
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contributions_refund_bounds check (refunded_amount >= 0 and refunded_amount <= amount),
  constraint contributions_paid_at_set check (
    status not in ('paid', 'refunded', 'partially_refunded') or paid_at is not null
  )
);

comment on column public.contributions.guest_email is 'Never exposed publicly. Visible to wedding members and admins only.';

create index contributions_item_status_idx on public.contributions (wishlist_item_id, status);
create index contributions_wedding_created_idx on public.contributions (wedding_id, created_at desc);
create index contributions_pending_expiry_idx on public.contributions (expires_at) where status = 'pending';

create trigger contributions_set_wedding_id
  before insert or update of wishlist_item_id on public.contributions
  for each row execute function private.set_wedding_id_from_item();
create trigger contributions_set_updated_at
  before update on public.contributions
  for each row execute function private.set_updated_at();
create trigger contributions_amount_immutable
  before update of amount on public.contributions
  for each row execute function private.prevent_amount_change();
create trigger contributions_no_delete
  before delete on public.contributions
  for each row execute function private.prevent_delete();

-- -----------------------------------------------------------------------------
-- payments
-- -----------------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.contributions (id) on delete restrict,
  provider text not null check (provider in ('razorpay', 'test')),
  provider_order_id text not null check (char_length(provider_order_id) between 1 and 128),
  provider_payment_id text check (provider_payment_id is null or char_length(provider_payment_id) between 1 and 128),
  amount bigint not null check (amount > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'created'
    check (status in ('created', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded')),
  method text check (method is null or char_length(method) <= 40),
  failure_reason text check (failure_reason is null or char_length(failure_reason) <= 500),
  is_test boolean not null default false,
  captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_provider_order_unique unique (provider, provider_order_id),
  constraint payments_provider_payment_unique unique (provider, provider_payment_id),
  constraint payments_test_provider_flagged check (provider <> 'test' or is_test),
  constraint payments_captured_at_set check (
    status not in ('captured', 'refunded', 'partially_refunded') or captured_at is not null
  )
);

create index payments_contribution_idx on public.payments (contribution_id);
create index payments_status_created_idx on public.payments (status, created_at desc);

create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function private.set_updated_at();
create trigger payments_amount_immutable
  before update of amount on public.payments
  for each row execute function private.prevent_amount_change();
create trigger payments_no_delete
  before delete on public.payments
  for each row execute function private.prevent_delete();

-- -----------------------------------------------------------------------------
-- payment_status_history — written automatically on every status change
-- -----------------------------------------------------------------------------

create table public.payment_status_history (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments (id) on delete restrict,
  from_status text,
  to_status text not null,
  -- Set per transaction by the payment service: select set_config('everafter.status_source', 'webhook', true)
  source text not null check (source in ('system', 'checkout_verify', 'webhook', 'admin', 'reconcile')),
  provider_event_id text,
  created_at timestamptz not null default now()
);

create index payment_status_history_payment_idx on public.payment_status_history (payment_id, created_at);

create trigger payment_status_history_append_only
  before update or delete on public.payment_status_history
  for each row execute function private.prevent_mutation();

create function private.log_payment_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source text := coalesce(nullif(current_setting('everafter.status_source', true), ''), 'system');
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.payment_status_history (payment_id, from_status, to_status, source, provider_event_id)
    values (
      new.id,
      case when tg_op = 'UPDATE' then old.status end,
      new.status,
      v_source,
      nullif(current_setting('everafter.provider_event_id', true), '')
    );
  end if;
  return new;
end;
$$;

create trigger payments_log_status
  after insert or update of status on public.payments
  for each row execute function private.log_payment_status();

-- -----------------------------------------------------------------------------
-- payment_events — raw provider webhooks, idempotent by provider event id
-- -----------------------------------------------------------------------------

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('razorpay', 'test')),
  provider_event_id text not null check (char_length(provider_event_id) between 1 and 128),
  event_type text not null check (char_length(event_type) between 1 and 80),
  payload jsonb not null,
  status text not null default 'received' check (status in ('received', 'processed', 'ignored', 'failed')),
  error text check (error is null or char_length(error) <= 2000),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint payment_events_provider_event_unique unique (provider, provider_event_id)
);

create index payment_events_status_idx on public.payment_events (status, created_at);

create trigger payment_events_no_delete
  before delete on public.payment_events
  for each row execute function private.prevent_delete();

-- -----------------------------------------------------------------------------
-- refunds — auditable refund ledger (payments.amount is never edited)
-- -----------------------------------------------------------------------------

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments (id) on delete restrict,
  provider_refund_id text check (provider_refund_id is null or char_length(provider_refund_id) between 1 and 128),
  amount bigint not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  reason text check (reason is null or char_length(reason) <= 500),
  initiated_by uuid references public.profiles (id) on delete set null,
  is_test boolean not null default false,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint refunds_processed_at_set check (status <> 'processed' or processed_at is not null)
);

create unique index refunds_provider_refund_unique on public.refunds (provider_refund_id) where provider_refund_id is not null;
create index refunds_payment_idx on public.refunds (payment_id);

create trigger refunds_set_updated_at
  before update on public.refunds
  for each row execute function private.set_updated_at();
create trigger refunds_amount_immutable
  before update of amount on public.refunds
  for each row execute function private.prevent_amount_change();
create trigger refunds_no_delete
  before delete on public.refunds
  for each row execute function private.prevent_delete();
