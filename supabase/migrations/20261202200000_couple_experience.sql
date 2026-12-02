-- =============================================================================
-- EverAfter · 10 · Couple experience (Phase 3)
--
--   1. One definition of "verified funding" (paid + partially refunded, net of
--      refunds) and of gift availability, shared by the public page and the
--      couple's dashboard.
--   2. One definition of the guest-facing view of a wedding and its wishlist
--      (privacy settings applied), shared by guests (get_public_*) and by the
--      couple's preview (get_*_preview), so the preview is exactly what guests see.
--   3. Member-only dashboard reads: full wishlist with funding, overview
--      statistics and recent activity.
--   4. Atomic wishlist reordering and slug suggestion for onboarding.
--
-- Security model is unchanged: private.* helpers are security definer and not
-- executable by API roles; every public function checks visibility or membership.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Shared building blocks (internal — not executable by anon/authenticated)
-- -----------------------------------------------------------------------------

-- Verified funding per item. Pending, failed, expired and fully refunded contributions never count.
create function private.wishlist_funding(p_wedding_id uuid)
returns table (wishlist_item_id uuid, raised bigint, contributors integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.wishlist_item_id,
    sum(c.amount - c.refunded_amount)::bigint,
    count(distinct lower(c.guest_email))::integer
  from public.contributions c
  where c.wedding_id = p_wedding_id
    and c.status in ('paid', 'partially_refunded')
  group by c.wishlist_item_id;
$$;

-- A gift is reserved/purchased while it has a purchased or an unexpired reserved reservation.
create function private.gift_availability(p_item_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select r.status
      from public.gift_reservations r
      where r.wishlist_item_id = p_item_id
        and (r.status = 'purchased' or (r.status = 'reserved' and r.expires_at > now()))
      order by (r.status = 'purchased') desc
      limit 1
    ),
    'available'
  );
$$;

-- Guest-facing wedding fields with the couple's detail-visibility settings applied.
create function private.wedding_public_view(p_wedding_id uuid)
returns table (
  id uuid,
  slug text,
  title text,
  partner_one_name text,
  partner_two_name text,
  cover_image text,
  profile_image text,
  story text,
  welcome_message text,
  wedding_date date,
  venue text,
  city text,
  show_contributor_names boolean,
  show_contribution_amounts boolean,
  show_guest_messages boolean,
  allow_anonymous boolean,
  allow_search_indexing boolean,
  min_contribution bigint,
  max_contribution bigint,
  published_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    w.id,
    w.slug,
    w.title,
    w.partner_one_name,
    w.partner_two_name,
    w.cover_image,
    w.profile_image,
    w.story,
    w.welcome_message,
    case when w.show_date then w.wedding_date end,
    case when w.show_venue then w.venue end,
    case when w.show_city then w.city end,
    w.show_contributor_names,
    w.show_contribution_amounts,
    w.show_guest_messages,
    w.allow_anonymous,
    w.allow_search_indexing,
    w.min_contribution,
    w.max_contribution,
    w.published_at,
    w.updated_at
  from public.weddings w
  where w.id = p_wedding_id;
$$;

-- Guest-facing wishlist: active/completed public items, privacy settings applied.
-- `created_at` is returned only so callers can order deterministically.
create function private.wishlist_public_view(p_wedding_id uuid)
returns table (
  id uuid,
  item_type text,
  title text,
  description text,
  category_slug text,
  category_name text,
  image_url text,
  target_amount bigint,
  product_price bigint,
  external_url text,
  suggested_amounts bigint[],
  allow_contributions boolean,
  allow_overfunding boolean,
  allow_reservation boolean,
  status text,
  sort_order integer,
  raised_amount bigint,
  funded_percent integer,
  contributor_count integer,
  availability text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.id,
    i.item_type,
    i.title,
    i.description,
    cat.slug,
    cat.name,
    i.image_url,
    i.target_amount,
    i.product_price,
    case when i.item_type = 'physical' then i.external_url end,
    i.suggested_amounts,
    i.allow_contributions,
    i.allow_overfunding,
    i.allow_reservation,
    i.status,
    i.sort_order,
    -- Funding applies to cash dreams and to physical gifts that accept cash contributions.
    case when (i.item_type = 'cash' or i.allow_contributions) and w.show_contribution_amounts
      then coalesce(f.raised, 0) end,
    case when i.item_type = 'cash' or i.allow_contributions then
      least(100, floor(coalesce(f.raised, 0) * 100.0 / coalesce(i.target_amount, i.product_price)))::integer
    end,
    case when (i.item_type = 'cash' or i.allow_contributions) and w.show_contributor_names
      then coalesce(f.contributors, 0) end,
    case when i.item_type = 'physical' then private.gift_availability(i.id) end,
    i.created_at
  from public.wishlist_items i
  join public.weddings w on w.id = i.wedding_id
  left join public.wishlist_categories cat on cat.id = i.category_id
  left join private.wishlist_funding(p_wedding_id) f on f.wishlist_item_id = i.id
  where i.wedding_id = p_wedding_id
    and i.is_public
    and i.status in ('active', 'completed');
$$;

revoke all on function
  private.wishlist_funding(uuid),
  private.gift_availability(uuid),
  private.wedding_public_view(uuid),
  private.wishlist_public_view(uuid)
from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Guest API (same signatures and grants as 20261202120700_public_api.sql)
--    and the couple's preview, both built on the shared views above.
-- -----------------------------------------------------------------------------

create or replace function public.get_public_wedding(p_slug text)
returns table (
  id uuid,
  slug text,
  title text,
  partner_one_name text,
  partner_two_name text,
  cover_image text,
  profile_image text,
  story text,
  welcome_message text,
  wedding_date date,
  venue text,
  city text,
  show_contributor_names boolean,
  show_contribution_amounts boolean,
  show_guest_messages boolean,
  allow_anonymous boolean,
  allow_search_indexing boolean,
  min_contribution bigint,
  max_contribution bigint,
  published_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.*
  from public.weddings w
  cross join lateral private.wedding_public_view(w.id) v
  where w.slug = lower(trim(p_slug))
    and private.is_wedding_publicly_visible(w.id);
$$;

create or replace function public.get_public_wishlist(p_wedding_id uuid)
returns table (
  id uuid,
  item_type text,
  title text,
  description text,
  category_slug text,
  category_name text,
  image_url text,
  target_amount bigint,
  product_price bigint,
  external_url text,
  suggested_amounts bigint[],
  allow_contributions boolean,
  allow_overfunding boolean,
  allow_reservation boolean,
  status text,
  sort_order integer,
  raised_amount bigint,
  funded_percent integer,
  contributor_count integer,
  availability text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    v.id, v.item_type, v.title, v.description, v.category_slug, v.category_name, v.image_url,
    v.target_amount, v.product_price, v.external_url, v.suggested_amounts, v.allow_contributions,
    v.allow_overfunding, v.allow_reservation, v.status, v.sort_order, v.raised_amount,
    v.funded_percent, v.contributor_count, v.availability
  from private.wishlist_public_view(p_wedding_id) v
  where private.is_wedding_publicly_visible(p_wedding_id)
  order by v.sort_order, v.created_at;
$$;

-- The couple's preview: exactly what guests would see, for any status (including drafts).
create function public.get_wedding_preview(p_wedding_id uuid)
returns table (
  id uuid,
  slug text,
  title text,
  partner_one_name text,
  partner_two_name text,
  cover_image text,
  profile_image text,
  story text,
  welcome_message text,
  wedding_date date,
  venue text,
  city text,
  show_contributor_names boolean,
  show_contribution_amounts boolean,
  show_guest_messages boolean,
  allow_anonymous boolean,
  allow_search_indexing boolean,
  min_contribution bigint,
  max_contribution bigint,
  published_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select v.*
  from private.wedding_public_view(p_wedding_id) v
  where private.is_wedding_member(p_wedding_id);
$$;

create function public.get_wishlist_preview(p_wedding_id uuid)
returns table (
  id uuid,
  item_type text,
  title text,
  description text,
  category_slug text,
  category_name text,
  image_url text,
  target_amount bigint,
  product_price bigint,
  external_url text,
  suggested_amounts bigint[],
  allow_contributions boolean,
  allow_overfunding boolean,
  allow_reservation boolean,
  status text,
  sort_order integer,
  raised_amount bigint,
  funded_percent integer,
  contributor_count integer,
  availability text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    v.id, v.item_type, v.title, v.description, v.category_slug, v.category_name, v.image_url,
    v.target_amount, v.product_price, v.external_url, v.suggested_amounts, v.allow_contributions,
    v.allow_overfunding, v.allow_reservation, v.status, v.sort_order, v.raised_amount,
    v.funded_percent, v.contributor_count, v.availability
  from private.wishlist_public_view(p_wedding_id) v
  where private.is_wedding_member(p_wedding_id)
  order by v.sort_order, v.created_at;
$$;

-- -----------------------------------------------------------------------------
-- 3. Dashboard reads (wedding members only; nothing is masked for the couple)
-- -----------------------------------------------------------------------------

create function public.get_dashboard_wishlist(p_wedding_id uuid)
returns table (
  id uuid,
  item_type text,
  title text,
  description text,
  category_id uuid,
  category_name text,
  image_url text,
  target_amount bigint,
  product_price bigint,
  external_url text,
  suggested_amounts bigint[],
  allow_contributions boolean,
  allow_overfunding boolean,
  allow_reservation boolean,
  is_public boolean,
  status text,
  sort_order integer,
  created_at timestamptz,
  updated_at timestamptz,
  raised_amount bigint,
  contributor_count integer,
  availability text,
  -- True when contributions or reservations exist: the item can be archived but never deleted.
  has_history boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    i.id,
    i.item_type,
    i.title,
    i.description,
    i.category_id,
    cat.name,
    i.image_url,
    i.target_amount,
    i.product_price,
    i.external_url,
    i.suggested_amounts,
    i.allow_contributions,
    i.allow_overfunding,
    i.allow_reservation,
    i.is_public,
    i.status,
    i.sort_order,
    i.created_at,
    i.updated_at,
    coalesce(f.raised, 0)::bigint,
    coalesce(f.contributors, 0)::integer,
    case when i.item_type = 'physical' then private.gift_availability(i.id) end,
    exists (select 1 from public.contributions c where c.wishlist_item_id = i.id)
      or exists (select 1 from public.gift_reservations r where r.wishlist_item_id = i.id)
  from public.wishlist_items i
  left join public.wishlist_categories cat on cat.id = i.category_id
  left join private.wishlist_funding(p_wedding_id) f on f.wishlist_item_id = i.id
  where i.wedding_id = p_wedding_id
    and private.is_wedding_member(p_wedding_id)
  order by i.sort_order, i.created_at;
$$;

-- Overview statistics. Every figure comes from verified records; archived items are excluded
-- from item counts but money they received still counts towards the total.
create function public.get_wedding_stats(p_wedding_id uuid)
returns table (
  total_raised bigint,
  contribution_count integer,
  contributor_count integer,
  item_count integer,
  dream_count integer,
  dreams_funded integer,
  remaining_funding bigint,
  gift_count integer,
  gifts_reserved integer,
  gifts_purchased integer,
  includes_test_data boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with items as (
    select i.item_type, i.status, i.target_amount, coalesce(f.raised, 0) as raised
    from public.wishlist_items i
    left join private.wishlist_funding(p_wedding_id) f on f.wishlist_item_id = i.id
    where i.wedding_id = p_wedding_id and i.status <> 'archived'
  ),
  verified as (
    select c.amount - c.refunded_amount as net, lower(c.guest_email) as email, c.is_test
    from public.contributions c
    where c.wedding_id = p_wedding_id and c.status in ('paid', 'partially_refunded')
  ),
  active_reservations as (
    select r.status
    from public.gift_reservations r
    where r.wedding_id = p_wedding_id
      and (r.status = 'purchased' or (r.status = 'reserved' and r.expires_at > now()))
  )
  select
    coalesce((select sum(v.net) from verified v), 0)::bigint,
    (select count(*) from verified)::integer,
    (select count(distinct v.email) from verified v)::integer,
    (select count(*) from items)::integer,
    (select count(*) from items i where i.item_type = 'cash')::integer,
    (select count(*) from items i where i.item_type = 'cash' and i.raised >= i.target_amount)::integer,
    -- Still needed across dreams that are open (active or paused), never negative per dream.
    coalesce((
      select sum(greatest(0, i.target_amount - i.raised))
      from items i
      where i.item_type = 'cash' and i.status in ('active', 'inactive')
    ), 0)::bigint,
    (select count(*) from items i where i.item_type = 'physical')::integer,
    (select count(*) from active_reservations r where r.status = 'reserved')::integer,
    (select count(*) from active_reservations r where r.status = 'purchased')::integer,
    exists (select 1 from verified v where v.is_test)
  where private.is_wedding_member(p_wedding_id);
$$;

-- Recent verified contributions and gift reservations, newest first.
create function public.get_wedding_activity(p_wedding_id uuid, p_limit integer default 10)
returns table (
  kind text,
  occurred_at timestamptz,
  item_id uuid,
  item_title text,
  guest_name text,
  is_anonymous boolean,
  amount bigint,
  message text,
  is_test boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.kind, a.occurred_at, a.item_id, a.item_title, a.guest_name, a.is_anonymous, a.amount,
         a.message, a.is_test
  from (
    select
      'contribution'::text as kind,
      coalesce(c.paid_at, c.created_at) as occurred_at,
      i.id as item_id,
      i.title as item_title,
      c.guest_name,
      c.is_anonymous,
      (c.amount - c.refunded_amount)::bigint as amount,
      c.message,
      c.is_test
    from public.contributions c
    join public.wishlist_items i on i.id = c.wishlist_item_id
    where c.wedding_id = p_wedding_id
      and c.status in ('paid', 'partially_refunded')
    union all
    select
      case r.status when 'purchased' then 'gift_purchased' else 'gift_reserved' end,
      coalesce(r.purchased_at, r.created_at),
      i.id,
      i.title,
      r.guest_name,
      false,
      null::bigint,
      null::text,
      false
    from public.gift_reservations r
    join public.wishlist_items i on i.id = r.wishlist_item_id
    where r.wedding_id = p_wedding_id
      and (r.status = 'purchased' or (r.status = 'reserved' and r.expires_at > now()))
  ) a
  where private.is_wedding_member(p_wedding_id)
  order by a.occurred_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

-- -----------------------------------------------------------------------------
-- 4. Mutations and onboarding helpers
-- -----------------------------------------------------------------------------

-- Applies a new display order in one statement. Runs as the caller, so RLS limits it to the
-- caller's own wedding; all-or-nothing if any id is unknown, foreign or no longer visible.
create function public.reorder_wishlist_items(p_wedding_id uuid, p_item_ids uuid[])
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_item_ids is null or cardinality(p_item_ids) = 0 or cardinality(p_item_ids) > 500 then
    raise exception 'Provide between 1 and 500 wishlist item ids'
      using errcode = 'invalid_parameter_value';
  end if;

  if (select count(distinct x) from unnest(p_item_ids) as x) <> cardinality(p_item_ids) then
    raise exception 'Each wishlist item may appear only once'
      using errcode = 'invalid_parameter_value';
  end if;

  update public.wishlist_items i
     set sort_order = (o.position * 10)::integer
    from unnest(p_item_ids) with ordinality as o(item_id, position)
   where i.id = o.item_id
     and i.wedding_id = p_wedding_id;

  get diagnostics v_count = row_count;

  if v_count <> cardinality(p_item_ids) then
    raise exception 'The wishlist changed while it was being reordered'
      using errcode = 'no_data_found';
  end if;

  return v_count;
end;
$$;

-- First available slug from an ordered list of candidates (onboarding suggestions).
-- Reveals nothing beyond availability, like is_slug_available().
create function public.first_available_slug(p_candidates text[])
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.slug
  from unnest(p_candidates) with ordinality as c(slug, position)
  where cardinality(p_candidates) <= 20
    and public.is_slug_available(c.slug)
  order by c.position
  limit 1;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------
revoke all on function
  public.get_wedding_preview(uuid),
  public.get_wishlist_preview(uuid),
  public.get_dashboard_wishlist(uuid),
  public.get_wedding_stats(uuid),
  public.get_wedding_activity(uuid, integer),
  public.reorder_wishlist_items(uuid, uuid[]),
  public.first_available_slug(text[])
from public, anon;

grant execute on function
  public.get_wedding_preview(uuid),
  public.get_wishlist_preview(uuid),
  public.get_dashboard_wishlist(uuid),
  public.get_wedding_stats(uuid),
  public.get_wedding_activity(uuid, integer),
  public.reorder_wishlist_items(uuid, uuid[]),
  public.first_available_slug(text[])
to authenticated, service_role;
