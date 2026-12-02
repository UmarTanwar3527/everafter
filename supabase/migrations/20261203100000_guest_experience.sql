-- =============================================================================
-- EverAfter · 11 · Guest experience (Phase 4)
--
--   1. Item lookups for guest pages that only know an item id (contribute,
--      reserve): resolve the wedding's slug when — and only when — the item is
--      publicly visible.
--   2. One definition of a dream's remaining capacity (verified funding plus
--      live pending checkouts), used by the guest form to show real limits and,
--      in Phase 5, by create_pending_contribution() under a row lock.
--   3. The guest "blessings" wall: verified contributions with the couple's
--      privacy settings applied (names, messages, amounts, anonymity), shared by
--      the public page and the couple's preview.
--   4. Sitemap entries: only weddings whose couples opted in to search engines.
--
-- Security model unchanged: private.* helpers are not executable by API roles;
-- every public function checks visibility (guests) or membership (couples).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Item → wedding slug (guests)
-- -----------------------------------------------------------------------------

create function public.get_public_item_slug(p_item_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select w.slug
  from public.wishlist_items i
  join public.weddings w on w.id = i.wedding_id
  where i.id = p_item_id
    and i.is_public
    and i.status in ('active', 'completed')
    and private.is_wedding_publicly_visible(w.id);
$$;

-- -----------------------------------------------------------------------------
-- 2. Contribution capacity
-- -----------------------------------------------------------------------------

-- Money already committed to an item: verified (paid, net of refunds) plus checkouts still in progress.
-- Pending rows past their expiry no longer hold capacity, even before the clean-up job marks them expired.
create function private.item_committed_amount(p_item_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(
    case
      when c.status in ('paid', 'partially_refunded') then c.amount - c.refunded_amount
      when c.status = 'pending' and c.expires_at > now() then c.amount
      else 0
    end
  ), 0)::bigint
  from public.contributions c
  where c.wishlist_item_id = p_item_id;
$$;

/*
  What a guest may contribute to an item right now.
    accepts      — false when the item is unavailable, closed or fully committed
    reason       — null | 'item_unavailable' | 'closed' | 'fully_funded'
    min_amount   — the wedding's minimum, lowered to the remaining amount when less than that remains
                   (so the last rupees of a dream can always be given)
    max_amount   — the wedding's maximum, capped by the remaining amount unless overfunding is allowed
    remaining    — target minus committed money (null when overfunding is allowed)
*/
create function private.contribution_capacity(p_item_id uuid)
returns table (
  accepts boolean,
  reason text,
  min_amount bigint,
  max_amount bigint,
  remaining bigint,
  wedding_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_item public.wishlist_items%rowtype;
  v_wedding public.weddings%rowtype;
  v_target bigint;
  v_remaining bigint;
begin
  select * into v_item from public.wishlist_items where id = p_item_id;
  if not found then
    return query select false, 'item_unavailable'::text, null::bigint, null::bigint, null::bigint, null::uuid;
    return;
  end if;

  select * into v_wedding from public.weddings where id = v_item.wedding_id;
  if not v_item.is_public or not private.is_wedding_publicly_visible(v_wedding.id) then
    return query select false, 'item_unavailable'::text, null::bigint, null::bigint, null::bigint, null::uuid;
    return;
  end if;

  -- Cash dreams and gifts that accept cash contributions; both need contributions switched on.
  if v_item.status <> 'active' or not v_item.allow_contributions then
    return query select false, 'closed'::text, null::bigint, null::bigint, null::bigint, v_wedding.id;
    return;
  end if;

  if v_item.allow_overfunding then
    return query select true, null::text, v_wedding.min_contribution, v_wedding.max_contribution,
      null::bigint, v_wedding.id;
    return;
  end if;

  v_target := coalesce(v_item.target_amount, v_item.product_price);
  v_remaining := v_target - private.item_committed_amount(v_item.id);

  if v_remaining <= 0 then
    return query select false, 'fully_funded'::text, null::bigint, null::bigint, 0::bigint, v_wedding.id;
    return;
  end if;

  return query select
    true,
    null::text,
    least(v_wedding.min_contribution, v_remaining),
    least(v_wedding.max_contribution, v_remaining),
    v_remaining,
    v_wedding.id;
end;
$$;

-- Guest-facing limits for the contribution form. The server re-checks under a row lock when the
-- contribution is created (Phase 5), so this is guidance, never the authority.
create function public.get_contribution_limits(p_item_id uuid)
returns table (accepts boolean, reason text, min_amount bigint, max_amount bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select c.accepts, c.reason, c.min_amount, c.max_amount
  from private.contribution_capacity(p_item_id) c;
$$;

-- -----------------------------------------------------------------------------
-- 3. Blessings wall (privacy applied)
-- -----------------------------------------------------------------------------

/*
  Verified contributions as guests may see them:
    display_name — the guest's name only when names are public and the guest did not choose anonymity
    message      — only when the couple shows guest messages
    amount       — only when amounts are public and the guest is not anonymous (net of refunds)
  Rows with neither a name nor a message to show are omitted. Emails are never returned.
*/
create function private.public_blessings(p_wedding_id uuid, p_item_id uuid, p_limit integer)
returns table (
  id uuid,
  item_id uuid,
  item_title text,
  display_name text,
  message text,
  amount bigint,
  given_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, b.item_id, b.item_title, b.display_name, b.message, b.amount, b.given_at
  from (
    select
      c.id,
      i.id as item_id,
      i.title as item_title,
      case when w.show_contributor_names and not c.is_anonymous then c.guest_name end as display_name,
      case when w.show_guest_messages then nullif(trim(c.message), '') end as message,
      case when w.show_contribution_amounts and not c.is_anonymous
        then (c.amount - c.refunded_amount)::bigint end as amount,
      coalesce(c.paid_at, c.created_at) as given_at
    from public.contributions c
    join public.wishlist_items i on i.id = c.wishlist_item_id
    join public.weddings w on w.id = c.wedding_id
    where c.wedding_id = p_wedding_id
      and c.status in ('paid', 'partially_refunded')
      and i.is_public
      and i.status in ('active', 'completed')
      and (p_item_id is null or c.wishlist_item_id = p_item_id)
  ) b
  where b.display_name is not null or b.message is not null
  order by b.given_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 50);
$$;

create function public.get_public_blessings(
  p_wedding_id uuid,
  p_item_id uuid default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  item_id uuid,
  item_title text,
  display_name text,
  message text,
  amount bigint,
  given_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.*
  from private.public_blessings(p_wedding_id, p_item_id, p_limit) b
  where private.is_wedding_publicly_visible(p_wedding_id);
$$;

-- The couple's preview of the same wall (any status, members only).
create function public.get_blessings_preview(
  p_wedding_id uuid,
  p_item_id uuid default null,
  p_limit integer default 24
)
returns table (
  id uuid,
  item_id uuid,
  item_title text,
  display_name text,
  message text,
  amount bigint,
  given_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select b.*
  from private.public_blessings(p_wedding_id, p_item_id, p_limit) b
  where private.is_wedding_member(p_wedding_id);
$$;

-- -----------------------------------------------------------------------------
-- 4. Sitemap: only couples who opted in to search engines
-- -----------------------------------------------------------------------------

create function public.get_indexable_weddings()
returns table (slug text, updated_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select w.slug, w.updated_at
  from public.weddings w
  where w.allow_search_indexing
    and private.is_wedding_publicly_visible(w.id)
  order by w.updated_at desc
  limit 45000;
$$;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

revoke all on function
  private.item_committed_amount(uuid),
  private.contribution_capacity(uuid),
  private.public_blessings(uuid, uuid, integer)
from public, anon, authenticated;

revoke all on function
  public.get_public_item_slug(uuid),
  public.get_contribution_limits(uuid),
  public.get_public_blessings(uuid, uuid, integer),
  public.get_blessings_preview(uuid, uuid, integer),
  public.get_indexable_weddings()
from public;

grant execute on function
  public.get_public_item_slug(uuid),
  public.get_contribution_limits(uuid),
  public.get_public_blessings(uuid, uuid, integer),
  public.get_indexable_weddings()
to anon, authenticated, service_role;

revoke all on function public.get_blessings_preview(uuid, uuid, integer) from anon;
grant execute on function public.get_blessings_preview(uuid, uuid, integer) to authenticated, service_role;
