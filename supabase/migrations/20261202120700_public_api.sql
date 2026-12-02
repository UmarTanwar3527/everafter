-- =============================================================================
-- EverAfter · 08 · Public read API for wedding pages
--
-- Guests (anon) never query tables directly. These security-definer functions
-- return only public-safe columns of published, public, non-suspended weddings
-- whose owner account is active, and apply the couple's privacy settings.
--
-- Funding rules (brief §10): only paid / partially refunded contributions count,
-- net of refunds. Pending, failed, expired and refunded contributions never do.
-- Privacy rules (brief §11):
--   * wedding date / venue / city only when show_date / show_venue / show_city
--   * raised_amount only when show_contribution_amounts (funded_percent is always given)
--   * contributor_count only when show_contributor_names
-- =============================================================================

create function private.is_wedding_publicly_visible(p_wedding_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.weddings w
    join public.profiles p on p.id = w.owner_id
    where w.id = p_wedding_id
      and w.status = 'published'
      and w.is_public
      and w.suspended_at is null
      and p.status = 'active'
  );
$$;

create function public.get_public_wedding(p_slug text)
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
  where w.slug = lower(trim(p_slug))
    and private.is_wedding_publicly_visible(w.id);
$$;

create function public.get_public_wishlist(p_wedding_id uuid)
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
  with wedding as (
    select w.id, w.show_contribution_amounts, w.show_contributor_names
    from public.weddings w
    where w.id = p_wedding_id and private.is_wedding_publicly_visible(w.id)
  ),
  funding as (
    select
      c.wishlist_item_id,
      sum(c.amount - c.refunded_amount)::bigint as raised,
      count(distinct lower(c.guest_email))::integer as contributors
    from public.contributions c
    where c.wedding_id = p_wedding_id
      and c.status in ('paid', 'partially_refunded')
    group by c.wishlist_item_id
  )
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
    -- Funding fields apply to cash dreams and to physical gifts that accept cash contributions.
    case when (i.item_type = 'cash' or i.allow_contributions) and wedding.show_contribution_amounts
      then coalesce(f.raised, 0) end,
    case
      when i.item_type = 'cash' or i.allow_contributions then
        least(100, floor(coalesce(f.raised, 0) * 100.0 / coalesce(i.target_amount, i.product_price)))::integer
    end,
    case when (i.item_type = 'cash' or i.allow_contributions) and wedding.show_contributor_names
      then coalesce(f.contributors, 0) end,
    case
      when i.item_type = 'physical' then coalesce(
        (
          select r.status
          from public.gift_reservations r
          where r.wishlist_item_id = i.id
            and (r.status = 'purchased' or (r.status = 'reserved' and r.expires_at > now()))
          limit 1
        ),
        'available'
      )
    end
  from public.wishlist_items i
  join wedding on wedding.id = i.wedding_id
  left join public.wishlist_categories cat on cat.id = i.category_id
  left join funding f on f.wishlist_item_id = i.id
  where i.is_public and i.status in ('active', 'completed')
  order by i.sort_order, i.created_at;
$$;

revoke all on function private.is_wedding_publicly_visible(uuid) from public;
grant execute on function private.is_wedding_publicly_visible(uuid) to anon, authenticated, service_role;

revoke all on function public.get_public_wedding(text), public.get_public_wishlist(uuid) from public;
grant execute on function public.get_public_wedding(text), public.get_public_wishlist(uuid)
  to anon, authenticated, service_role;
