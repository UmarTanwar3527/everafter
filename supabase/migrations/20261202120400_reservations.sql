-- =============================================================================
-- EverAfter · 05 · Physical gift reservations
-- The reservation workflow functions (reserve / confirm purchase / cancel /
-- expire) are added in Phase 6; the table-level guarantees are enforced here.
-- =============================================================================

create table public.gift_reservations (
  id uuid primary key default gen_random_uuid(),
  wishlist_item_id uuid not null references public.wishlist_items (id) on delete restrict,
  wedding_id uuid not null references public.weddings (id) on delete restrict,
  guest_name text not null check (char_length(trim(guest_name)) between 1 and 80),
  guest_email text not null check (private.is_plausible_email(guest_email)),
  status text not null default 'reserved' check (status in ('reserved', 'purchased', 'cancelled', 'expired')),
  -- SHA-256 (hex) of a 32-byte random token. The raw token exists only in the guest's link.
  reservation_token_hash text not null unique check (reservation_token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null default (now() + interval '7 days'),
  purchased_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint gift_reservations_purchased_at_set check (status <> 'purchased' or purchased_at is not null),
  constraint gift_reservations_cancelled_at_set check (status <> 'cancelled' or cancelled_at is not null)
);

comment on column public.gift_reservations.purchased_at is 'Guest-confirmed purchase time. Unverified: there is no store integration.';

-- At most one active (reserved or purchased) reservation per gift — the database prevents double reservations.
create unique index gift_reservations_one_active_per_item
  on public.gift_reservations (wishlist_item_id)
  where status in ('reserved', 'purchased');

create index gift_reservations_wedding_idx on public.gift_reservations (wedding_id, created_at desc);
create index gift_reservations_expiry_idx on public.gift_reservations (expires_at) where status = 'reserved';

create trigger gift_reservations_set_wedding_id
  before insert or update of wishlist_item_id on public.gift_reservations
  for each row execute function private.set_wedding_id_from_item();
create trigger gift_reservations_set_updated_at
  before update on public.gift_reservations
  for each row execute function private.set_updated_at();

-- Reservations may only be created for physical gifts that accept reservations.
create function private.gift_reservations_validate_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.wishlist_items i
    where i.id = new.wishlist_item_id and i.item_type = 'physical' and i.allow_reservation
  ) then
    raise exception 'This wishlist item cannot be reserved' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger gift_reservations_validate_item
  before insert on public.gift_reservations
  for each row execute function private.gift_reservations_validate_item();

-- -----------------------------------------------------------------------------
-- Wishlist items with financial or reservation history are archived, never deleted.
-- -----------------------------------------------------------------------------

create function private.wishlist_items_guard_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.contributions c where c.wishlist_item_id = old.id)
     or exists (select 1 from public.gift_reservations r where r.wishlist_item_id = old.id) then
    raise exception 'This item has contributions or reservations; archive it instead of deleting it'
      using errcode = 'foreign_key_violation';
  end if;
  return old;
end;
$$;

create trigger wishlist_items_guard_delete
  before delete on public.wishlist_items
  for each row execute function private.wishlist_items_guard_delete();
