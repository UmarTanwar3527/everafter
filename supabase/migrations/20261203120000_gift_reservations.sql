-- =============================================================================
-- EverAfter · 13 · Physical gift reservations (Phase 6)
--
-- Guests never touch gift_reservations directly. Every guest action goes through
-- the server, which hashes the guest's secret token and calls one of these
-- service-role functions. The couple manages reservations through a
-- member-checked function. Double reservations are impossible: the item row is
-- locked while reserving, and the existing partial unique index allows only one
-- reserved/purchased row per gift even under concurrent transactions.
--
-- States: reserved → purchased | cancelled | expired.  "available" is derived.
-- Purchases are confirmed by the guest and are labelled unverified everywhere.
-- =============================================================================

alter table public.gift_reservations
  add column reminder_sent_at timestamptz;

create index gift_reservations_reminder_idx on public.gift_reservations (expires_at)
  where status = 'reserved' and reminder_sent_at is null;

-- Holds can be extended, but never beyond 30 days from the original reservation.
alter table public.gift_reservations
  add constraint gift_reservations_max_hold check (expires_at <= created_at + interval '30 days');

-- -----------------------------------------------------------------------------
-- Shared view of a reservation for its guest (token holder)
-- -----------------------------------------------------------------------------

create function private.reservation_view(p_reservation_id uuid)
returns table (
  id uuid,
  status text,
  guest_name text,
  guest_email text,
  expires_at timestamptz,
  purchased_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz,
  can_extend boolean,
  item_id uuid,
  item_title text,
  item_description text,
  item_image_url text,
  product_price bigint,
  external_url text,
  wedding_id uuid,
  wedding_slug text,
  partner_one_name text,
  partner_two_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    -- A hold past its expiry is expired even before the clean-up job runs.
    case when r.status = 'reserved' and r.expires_at <= now() then 'expired' else r.status end,
    r.guest_name,
    r.guest_email,
    r.expires_at,
    r.purchased_at,
    r.cancelled_at,
    r.created_at,
    r.status = 'reserved' and r.expires_at > now()
      and r.expires_at < r.created_at + interval '30 days',
    i.id,
    i.title,
    i.description,
    i.image_url,
    i.product_price,
    i.external_url,
    w.id,
    w.slug,
    w.partner_one_name,
    w.partner_two_name
  from public.gift_reservations r
  join public.wishlist_items i on i.id = r.wishlist_item_id
  join public.weddings w on w.id = r.wedding_id
  where r.id = p_reservation_id;
$$;

-- Marks this item's lapsed holds as expired so the unique index frees the gift.
create function private.expire_item_holds(p_item_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.gift_reservations
     set status = 'expired'
   where wishlist_item_id = p_item_id
     and status = 'reserved'
     and expires_at <= now();
$$;

-- -----------------------------------------------------------------------------
-- Guest: reserve
-- -----------------------------------------------------------------------------

/*
  outcome: created | item_unavailable | not_reservable | already_reserved | already_purchased
  The id is chosen by the server: the guest's link token is derived from it (src/lib/security/tokens.ts).
*/
create function public.create_gift_reservation(
  p_reservation_id uuid,
  p_item_id uuid,
  p_guest_name text,
  p_guest_email text,
  p_token_hash text,
  p_hold_days integer default 7
)
returns table (outcome text, reservation_id uuid, wedding_id uuid, expires_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_item public.wishlist_items%rowtype;
  v_active text;
  v_id uuid;
  v_expires timestamptz;
begin
  -- Serialise reservations of this gift.
  select * into v_item from public.wishlist_items where id = p_item_id for update;
  if not found or not v_item.is_public or not private.is_wedding_publicly_visible(v_item.wedding_id) then
    return query select 'item_unavailable'::text, null::uuid, null::uuid, null::timestamptz;
    return;
  end if;

  if v_item.item_type <> 'physical' or not v_item.allow_reservation or v_item.status <> 'active' then
    return query select 'not_reservable'::text, null::uuid, v_item.wedding_id, null::timestamptz;
    return;
  end if;

  perform private.expire_item_holds(p_item_id);

  select r.status into v_active
  from public.gift_reservations r
  where r.wishlist_item_id = p_item_id and r.status in ('reserved', 'purchased')
  limit 1;
  if v_active is not null then
    return query select
      case when v_active = 'purchased' then 'already_purchased' else 'already_reserved' end,
      null::uuid, v_item.wedding_id, null::timestamptz;
    return;
  end if;

  insert into public.gift_reservations (
    id, wishlist_item_id, guest_name, guest_email, status, reservation_token_hash, expires_at
  ) values (
    coalesce(p_reservation_id, gen_random_uuid()),
    p_item_id,
    trim(p_guest_name),
    lower(trim(p_guest_email)),
    'reserved',
    p_token_hash,
    now() + make_interval(days => least(greatest(coalesce(p_hold_days, 7), 1), 14))
  )
  returning id, gift_reservations.expires_at into v_id, v_expires;

  return query select 'created'::text, v_id, v_item.wedding_id, v_expires;
end;
$$;

-- -----------------------------------------------------------------------------
-- Guest: read and act with the token
-- -----------------------------------------------------------------------------

create function public.get_reservation_by_token(p_token_hash text)
returns table (
  id uuid,
  status text,
  guest_name text,
  guest_email text,
  expires_at timestamptz,
  purchased_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz,
  can_extend boolean,
  item_id uuid,
  item_title text,
  item_description text,
  item_image_url text,
  product_price bigint,
  external_url text,
  wedding_id uuid,
  wedding_slug text,
  partner_one_name text,
  partner_two_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.*
  from public.gift_reservations r
  cross join lateral private.reservation_view(r.id) v
  where r.reservation_token_hash = p_token_hash;
$$;

/*
  p_action: confirm_purchase | cancel | extend
  outcome: applied | duplicate | not_found | not_allowed | taken
    - confirm_purchase: reserved (even if the hold lapsed, as long as nobody else holds the gift) → purchased
    - cancel:           reserved → cancelled (a purchase cannot be undone by the guest)
    - extend:           reserved and unexpired → +7 days, capped at 30 days from the reservation
  newly_purchased is true only for the call that recorded the purchase (notify the couple once).
*/
create function public.act_on_reservation(p_token_hash text, p_action text)
returns table (outcome text, reservation_id uuid, wedding_id uuid, status text, newly_purchased boolean)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_reservation public.gift_reservations%rowtype;
  v_effective text;
begin
  if p_action not in ('confirm_purchase', 'cancel', 'extend') then
    raise exception 'Unsupported reservation action %', p_action using errcode = 'invalid_parameter_value';
  end if;

  select * into v_reservation
  from public.gift_reservations
  where reservation_token_hash = p_token_hash
  for update;
  if not found then
    return query select 'not_found'::text, null::uuid, null::uuid, null::text, false;
    return;
  end if;

  -- Lock the gift too, so a purchase confirmation cannot race a new reservation of the same item.
  perform 1 from public.wishlist_items where id = v_reservation.wishlist_item_id for update;

  v_effective := case
    when v_reservation.status = 'reserved' and v_reservation.expires_at <= now() then 'expired'
    else v_reservation.status
  end;

  if p_action = 'confirm_purchase' then
    if v_effective = 'purchased' then
      return query select 'duplicate'::text, v_reservation.id, v_reservation.wedding_id, 'purchased'::text, false;
      return;
    end if;
    if v_effective = 'cancelled' then
      return query select 'not_allowed'::text, v_reservation.id, v_reservation.wedding_id, v_effective, false;
      return;
    end if;
    if v_effective = 'expired' and exists (
      select 1 from public.gift_reservations r
      where r.wishlist_item_id = v_reservation.wishlist_item_id
        and r.id <> v_reservation.id
        and (r.status = 'purchased' or (r.status = 'reserved' and r.expires_at > now()))
    ) then
      return query select 'taken'::text, v_reservation.id, v_reservation.wedding_id, v_effective, false;
      return;
    end if;

    update public.gift_reservations
       set status = 'purchased', purchased_at = now()
     where id = v_reservation.id;
    return query select 'applied'::text, v_reservation.id, v_reservation.wedding_id, 'purchased'::text, true;
    return;
  end if;

  if p_action = 'cancel' then
    if v_effective = 'cancelled' then
      return query select 'duplicate'::text, v_reservation.id, v_reservation.wedding_id, v_effective, false;
      return;
    end if;
    if v_effective <> 'reserved' then
      return query select 'not_allowed'::text, v_reservation.id, v_reservation.wedding_id, v_effective, false;
      return;
    end if;
    update public.gift_reservations
       set status = 'cancelled', cancelled_at = now()
     where id = v_reservation.id;
    return query select 'applied'::text, v_reservation.id, v_reservation.wedding_id, 'cancelled'::text, false;
    return;
  end if;

  -- extend
  if v_effective <> 'reserved' or v_reservation.expires_at >= v_reservation.created_at + interval '30 days' then
    return query select 'not_allowed'::text, v_reservation.id, v_reservation.wedding_id, v_effective, false;
    return;
  end if;
  update public.gift_reservations
     set expires_at = least(expires_at + interval '7 days', created_at + interval '30 days'),
         reminder_sent_at = null
   where id = v_reservation.id;
  return query select 'applied'::text, v_reservation.id, v_reservation.wedding_id, 'reserved'::text, false;
end;
$$;

-- -----------------------------------------------------------------------------
-- Couple: manage reservations of their own gifts
-- -----------------------------------------------------------------------------

/*
  p_action:
    release        reserved or purchased → cancelled (the gift becomes available again)
    mark_purchased reserved → purchased (e.g. the guest told the couple directly)
    extend         reserved → +7 days (capped at 30 days from the reservation)
  Runs as definer but checks membership of the reservation's wedding first.
*/
create function public.manage_gift_reservation(p_reservation_id uuid, p_action text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_reservation public.gift_reservations%rowtype;
  v_effective text;
begin
  if p_action not in ('release', 'mark_purchased', 'extend') then
    raise exception 'Unsupported reservation action %', p_action using errcode = 'invalid_parameter_value';
  end if;

  select * into v_reservation from public.gift_reservations where id = p_reservation_id for update;
  if not found or not private.is_wedding_member(v_reservation.wedding_id) then
    return 'not_found';
  end if;

  v_effective := case
    when v_reservation.status = 'reserved' and v_reservation.expires_at <= now() then 'expired'
    else v_reservation.status
  end;

  if p_action = 'release' then
    if v_effective not in ('reserved', 'purchased') then
      return 'not_allowed';
    end if;
    update public.gift_reservations
       set status = 'cancelled', cancelled_at = now()
     where id = v_reservation.id;
    return 'applied';
  end if;

  if p_action = 'mark_purchased' then
    if v_effective <> 'reserved' then
      return 'not_allowed';
    end if;
    update public.gift_reservations
       set status = 'purchased', purchased_at = now()
     where id = v_reservation.id;
    return 'applied';
  end if;

  if v_effective <> 'reserved' or v_reservation.expires_at >= v_reservation.created_at + interval '30 days' then
    return 'not_allowed';
  end if;
  update public.gift_reservations
     set expires_at = least(expires_at + interval '7 days', created_at + interval '30 days'),
         reminder_sent_at = null
   where id = v_reservation.id;
  return 'applied';
end;
$$;

-- -----------------------------------------------------------------------------
-- Maintenance (scheduled job)
-- -----------------------------------------------------------------------------

-- Expires abandoned checkouts and lapsed gift holds. Reads already treat both as expired; this keeps
-- stored statuses tidy for dashboards and reports.
create function public.expire_stale_records()
returns table (contributions_expired integer, reservations_expired integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_contributions integer;
  v_reservations integer;
begin
  update public.contributions
     set status = 'expired'
   where status = 'pending' and expires_at <= now();
  get diagnostics v_contributions = row_count;

  update public.gift_reservations
     set status = 'expired'
   where status = 'reserved' and expires_at <= now();
  get diagnostics v_reservations = row_count;

  return query select v_contributions, v_reservations;
end;
$$;

-- Holds ending within the window that have not been reminded yet.
create function public.get_reservations_due_reminder(p_within_hours integer, p_limit integer)
returns table (
  id uuid,
  guest_name text,
  guest_email text,
  expires_at timestamptz,
  item_title text,
  partner_one_name text,
  partner_two_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.guest_name, r.guest_email, r.expires_at, i.title, w.partner_one_name, w.partner_two_name
  from public.gift_reservations r
  join public.wishlist_items i on i.id = r.wishlist_item_id
  join public.weddings w on w.id = r.wedding_id
  where r.status = 'reserved'
    and r.reminder_sent_at is null
    and r.expires_at > now()
    and r.expires_at <= now() + make_interval(hours => least(greatest(coalesce(p_within_hours, 48), 1), 168))
  order by r.expires_at
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
$$;

create function public.mark_reservation_reminded(p_reservation_id uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.gift_reservations set reminder_sent_at = now() where id = p_reservation_id;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

revoke all on function
  private.reservation_view(uuid),
  private.expire_item_holds(uuid)
from public, anon, authenticated;

revoke all on function
  public.create_gift_reservation(uuid, uuid, text, text, text, integer),
  public.get_reservation_by_token(text),
  public.act_on_reservation(text, text),
  public.manage_gift_reservation(uuid, text),
  public.expire_stale_records(),
  public.get_reservations_due_reminder(integer, integer),
  public.mark_reservation_reminded(uuid)
from public, anon, authenticated;

grant execute on function
  public.create_gift_reservation(uuid, uuid, text, text, text, integer),
  public.get_reservation_by_token(text),
  public.act_on_reservation(text, text),
  public.expire_stale_records(),
  public.get_reservations_due_reminder(integer, integer),
  public.mark_reservation_reminded(uuid)
to service_role;

grant execute on function public.manage_gift_reservation(uuid, text) to authenticated, service_role;

-- reminder_sent_at is visible to couples alongside the other reservation columns (never the token hash).
grant select (reminder_sent_at) on public.gift_reservations to authenticated;
