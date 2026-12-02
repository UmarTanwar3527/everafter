-- =============================================================================
-- EverAfter · 07 · Row Level Security and privileges
--
-- Model (docs/SECURITY.md §6):
--   1. RLS is enabled on every table; with no matching policy, access is denied.
--   2. Privileges are reset and granted explicitly per table — and per column where
--      users must not change sensitive fields (status, ownership, suspension, money).
--   3. Public (anon) visitors never read tables directly; they use the
--      security-definer functions in 20261202120700_public_api.sql.
--   4. service_role (server only) bypasses RLS but is still bound by triggers
--      (append-only audit tables, no deletes of financial rows, immutable amounts).
-- Any table added later must enable RLS and grant privileges explicitly.
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.weddings enable row level security;
alter table public.wedding_members enable row level security;
alter table public.wishlist_categories enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.contributions enable row level security;
alter table public.payments enable row level security;
alter table public.payment_status_history enable row level security;
alter table public.payment_events enable row level security;
alter table public.refunds enable row level security;
alter table public.gift_reservations enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.admin_actions enable row level security;
alter table public.rate_limits enable row level security;

-- -----------------------------------------------------------------------------
-- Privileges: deny by default, then grant precisely.
-- -----------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

-- profiles: users edit only harmless personal fields.
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, phone) on public.profiles to authenticated;

grant select on public.admin_users to authenticated;

-- weddings: created as drafts; status/suspension/currency/ownership are not user-writable on insert,
-- and ownership, currency, publication timestamp and suspension are never user-updatable.
grant select, delete on public.weddings to authenticated;
grant insert (
  owner_id, title, partner_one_name, partner_two_name, slug, cover_image, profile_image, story,
  welcome_message, wedding_date, venue, city, onboarding_step, show_date, show_venue, show_city,
  show_contributor_names, show_contribution_amounts, show_guest_messages, allow_anonymous,
  allow_search_indexing, min_contribution, max_contribution
) on public.weddings to authenticated;
grant update (
  title, partner_one_name, partner_two_name, slug, cover_image, profile_image, story, welcome_message,
  wedding_date, venue, city, status, is_public, onboarding_step, show_date, show_venue, show_city,
  show_contributor_names, show_contribution_amounts, show_guest_messages, allow_anonymous,
  allow_search_indexing, min_contribution, max_contribution
) on public.weddings to authenticated;

grant select, delete on public.wedding_members to authenticated;
grant insert (wedding_id, user_id, role) on public.wedding_members to authenticated;
grant update (role) on public.wedding_members to authenticated;

grant select on public.wishlist_categories to anon, authenticated;
grant insert (slug, name, sort_order, is_active) on public.wishlist_categories to authenticated;
grant update (name, sort_order, is_active) on public.wishlist_categories to authenticated;

-- wishlist_items: the wedding and item type are fixed after creation.
grant select, delete on public.wishlist_items to authenticated;
grant insert (
  wedding_id, category_id, item_type, title, description, image_url, target_amount, product_price,
  external_url, suggested_amounts, allow_contributions, allow_overfunding, allow_reservation, is_public,
  status, sort_order
) on public.wishlist_items to authenticated;
grant update (
  category_id, title, description, image_url, target_amount, product_price, external_url,
  suggested_amounts, allow_contributions, allow_overfunding, allow_reservation, is_public, status, sort_order
) on public.wishlist_items to authenticated;

-- Financial tables: read-only for authenticated users (RLS narrows to members/admins); writes are server-side.
grant select on public.contributions to authenticated;
grant select on public.payments, public.payment_status_history, public.payment_events, public.refunds to authenticated;

-- Reservation token hashes are never readable through the API.
grant select (
  id, wishlist_item_id, wedding_id, guest_name, guest_email, status, expires_at, purchased_at,
  cancelled_at, created_at, updated_at
) on public.gift_reservations to authenticated;

grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

grant select on public.reports to authenticated;
grant update (status, reviewed_by, reviewed_at, resolution_notes) on public.reports to authenticated;

grant select on public.admin_actions to authenticated;
-- rate_limits: no API access at all.

-- -----------------------------------------------------------------------------
-- Policies
-- (select auth.uid()) / (select private.is_admin()) are wrapped so Postgres evaluates them once per query.
-- -----------------------------------------------------------------------------

-- profiles ----------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or private.shares_wedding_with(id)
    or (select private.is_admin())
  );

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- admin_users -------------------------------------------------------------------
create policy admin_users_select on public.admin_users
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- weddings ----------------------------------------------------------------------
create policy weddings_select on public.weddings
  for select to authenticated
  using (
    owner_id = (select auth.uid())          -- needed for INSERT … RETURNING before the owner membership exists
    or private.is_wedding_member(id)
    or (select private.is_admin())
  );

create policy weddings_insert_own on public.weddings
  for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.current_user_is_active()));

create policy weddings_update_members on public.weddings
  for update to authenticated
  using (private.is_wedding_member(id))
  with check (private.is_wedding_member(id));

create policy weddings_delete_owner_drafts on public.weddings
  for delete to authenticated
  using (private.is_wedding_member(id, array['owner']) and status = 'draft');

-- wedding_members ---------------------------------------------------------------
create policy wedding_members_select on public.wedding_members
  for select to authenticated
  using (private.is_wedding_member(wedding_id) or (select private.is_admin()));

create policy wedding_members_insert_by_owner on public.wedding_members
  for insert to authenticated
  with check (private.is_wedding_member(wedding_id, array['owner']) and role <> 'owner');

create policy wedding_members_update_by_owner on public.wedding_members
  for update to authenticated
  using (private.is_wedding_member(wedding_id, array['owner']) and role <> 'owner')
  with check (private.is_wedding_member(wedding_id, array['owner']) and role <> 'owner');

create policy wedding_members_delete on public.wedding_members
  for delete to authenticated
  using (
    role <> 'owner'
    and (private.is_wedding_member(wedding_id, array['owner']) or user_id = (select auth.uid()))
  );

-- wishlist_categories -----------------------------------------------------------
create policy wishlist_categories_select on public.wishlist_categories
  for select to anon, authenticated
  using (is_active or (select private.is_admin()));

create policy wishlist_categories_admin_insert on public.wishlist_categories
  for insert to authenticated
  with check ((select private.is_admin()));

create policy wishlist_categories_admin_update on public.wishlist_categories
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- wishlist_items ----------------------------------------------------------------
create policy wishlist_items_select on public.wishlist_items
  for select to authenticated
  using (private.is_wedding_member(wedding_id) or (select private.is_admin()));

create policy wishlist_items_insert_members on public.wishlist_items
  for insert to authenticated
  with check (private.is_wedding_member(wedding_id));

create policy wishlist_items_update_members on public.wishlist_items
  for update to authenticated
  using (private.is_wedding_member(wedding_id))
  with check (private.is_wedding_member(wedding_id));

create policy wishlist_items_delete_members on public.wishlist_items
  for delete to authenticated
  using (private.is_wedding_member(wedding_id));

-- contributions: couples see their own wedding's contributions; guests never query this table ----
create policy contributions_select on public.contributions
  for select to authenticated
  using (private.is_wedding_member(wedding_id) or (select private.is_admin()));

-- payments, history, raw webhook events, refunds: administrators only ------------
create policy payments_select_admin on public.payments
  for select to authenticated using ((select private.is_admin()));
create policy payment_status_history_select_admin on public.payment_status_history
  for select to authenticated using ((select private.is_admin()));
create policy payment_events_select_admin on public.payment_events
  for select to authenticated using ((select private.is_admin()));
create policy refunds_select_admin on public.refunds
  for select to authenticated using ((select private.is_admin()));

-- gift_reservations: couples see who reserved what; guests act only through token functions ----
create policy gift_reservations_select on public.gift_reservations
  for select to authenticated
  using (private.is_wedding_member(wedding_id) or (select private.is_admin()));

-- notifications -----------------------------------------------------------------
create policy notifications_select_own on public.notifications
  for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy notifications_update_own on public.notifications
  for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- reports and admin audit log: administrators only -------------------------------
create policy reports_select_admin on public.reports
  for select to authenticated using ((select private.is_admin()));

create policy reports_update_admin on public.reports
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy admin_actions_select_admin on public.admin_actions
  for select to authenticated using ((select private.is_admin()));
