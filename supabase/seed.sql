-- =============================================================================
-- EverAfter · DEVELOPMENT SEED DATA — NEVER RUN AGAINST PRODUCTION
--
-- Runs automatically after migrations on `supabase db reset` (local) and in the
-- database test suite. Everything here is fictional and clearly labelled:
--   * people are suffixed "(Demo)" and use @example.com addresses
--   * every contribution, payment and refund has is_test = true / provider 'test'
--   * the shared demo password is for local development only
--
-- Demo logins (local only):    password: EverAfterDemo1
--   rahul.demo@example.com  — owner of "Rahul & Priya" (published)
--   priya.demo@example.com  — partner on "Rahul & Priya"
--   aisha.demo@example.com  — owner of "Aisha & Kabir" (draft, not public)
--   admin.demo@example.com  — platform administrator
--
-- Expected public funding for "Rahul & Priya" (verified by tests/db):
--   Singapore Honeymoon  ₹23,103 raised (pending ₹1,001 and failed ₹5,001 excluded;
--                        ₹10,001 contribution partially refunded by ₹5,000)
--   First Home           ₹72,000 · Living Room Furniture ₹75,000 (fully funded)
--   Dream Vacation       ₹2,501   · Coffee Machine reserved by a guest
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Demo users (auth.users + email identities). Profiles are created by trigger.
-- -----------------------------------------------------------------------------
with demo_users (id, email, full_name) as (
  values
    ('11111111-1111-4111-8111-111111111111'::uuid, 'rahul.demo@example.com', 'Rahul Sharma (Demo)'),
    ('22222222-2222-4222-8222-222222222222'::uuid, 'priya.demo@example.com', 'Priya Verma (Demo)'),
    ('33333333-3333-4333-8333-333333333333'::uuid, 'aisha.demo@example.com', 'Aisha Khan (Demo)'),
    ('99999999-9999-4999-8999-999999999999'::uuid, 'admin.demo@example.com', 'EverAfter Admin (Demo)')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('EverAfterDemo1', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}'::jsonb,
  jsonb_build_object('full_name', full_name), now(), now(),
  '', '', '', ''
from demo_users;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select
  gen_random_uuid(), u.id, u.id::text,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%.demo@example.com';

insert into public.admin_users (user_id, role) values ('99999999-9999-4999-8999-999999999999', 'admin');

-- -----------------------------------------------------------------------------
-- Weddings
-- -----------------------------------------------------------------------------
insert into public.weddings (
  id, owner_id, title, partner_one_name, partner_two_name, slug, cover_image, story, welcome_message,
  wedding_date, venue, city, status, is_public, onboarding_step,
  show_contributor_names, show_contribution_amounts, show_guest_messages, allow_anonymous
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'Rahul & Priya (Demo)',
  'Rahul', 'Priya',
  'rahul-priya-demo',
  '/images/marketing/hero-henna-hands.jpg',
  'We met at a friend''s Diwali party in Jaipur and haven''t stopped talking since. (Demo content.)',
  'Your love and blessings mean the world to us.',
  '2027-02-20', 'Rambagh Gardens (Demo venue)', 'Jaipur',
  'published', true, 7,
  true, true, true, true
);

insert into public.wedding_members (wedding_id, user_id, role)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'partner');

insert into public.weddings (id, owner_id, title, partner_one_name, partner_two_name, slug, city, status, onboarding_step)
values (
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '33333333-3333-4333-8333-333333333333',
  'Aisha & Kabir (Demo draft)',
  'Aisha', 'Kabir',
  'aisha-kabir-demo',
  'Mumbai',
  'draft', 4
);

-- -----------------------------------------------------------------------------
-- Wishlist (PROJECT_BRIEF §27)
-- -----------------------------------------------------------------------------
insert into public.wishlist_items (
  id, wedding_id, category_id, item_type, title, description, image_url,
  target_amount, product_price, external_url, allow_contributions, allow_reservation, status, sort_order
)
select v.id::uuid, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', c.id, v.item_type, v.title, v.description, v.image_url,
       v.target_amount, v.product_price, v.external_url, v.allow_contributions, v.allow_reservation, 'active', v.sort_order
from (values
  ('c0000000-0000-4000-8000-000000000001', 'honeymoon-travel', 'cash', 'Singapore Honeymoon',
   'Hawker-centre dinners, Gardens by the Bay at night and a few lazy days by the pool.',
   '/images/samples/singapore-honeymoon.jpg', 15000000::bigint, null::bigint, null::text, true, false, 10),
  ('c0000000-0000-4000-8000-000000000002', 'first-home', 'cash', 'First Home',
   'Every rupee brings us closer to the down payment on our first place together.',
   '/images/samples/first-home.jpg', 50000000, null, null, true, false, 20),
  ('c0000000-0000-4000-8000-000000000003', 'home-essentials', 'physical', 'Coffee Machine',
   'For slow Sunday mornings and the friends who drop by unannounced.',
   '/images/samples/coffee-machine.jpg', null, 1899900, 'https://www.example.com/products/coffee-machine', false, true, 30),
  ('c0000000-0000-4000-8000-000000000004', 'home-essentials', 'cash', 'Living Room Furniture',
   'A sofa big enough for every family get-together.',
   '/images/samples/living-room-furniture.jpg', 7500000, null, null, true, false, 40),
  ('c0000000-0000-4000-8000-000000000005', 'honeymoon-travel', 'cash', 'Dream Vacation',
   'A first-anniversary escape somewhere warm, planned from day one.',
   '/images/samples/dream-vacation.jpg', 10000000, null, null, true, false, 50)
) as v (id, category_slug, item_type, title, description, image_url, target_amount, product_price,
        external_url, allow_contributions, allow_reservation, sort_order)
join public.wishlist_categories c on c.slug = v.category_slug;

-- A private (not public) item and an archived item: neither may appear on the public page.
insert into public.wishlist_items (wedding_id, item_type, title, target_amount, is_public, status, sort_order) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cash', 'Surprise for Priya (hidden)', 2500000, false, 'active', 60),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'cash', 'Old idea (archived)', 1000000, true, 'archived', 70);

insert into public.wishlist_items (wedding_id, item_type, title, target_amount, sort_order)
values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'cash', 'Goa Honeymoon', 12000000, 10);

-- -----------------------------------------------------------------------------
-- Test contributions and payments (simulated — is_test everywhere)
-- -----------------------------------------------------------------------------
insert into public.contributions (
  id, wishlist_item_id, guest_name, guest_email, amount, message, is_anonymous, status, paid_at, is_test, created_at
) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Ananya Iyer (Demo)', 'ananya.demo@example.com',
   500100, 'Eat all the laksa you can find!', false, 'paid', now() - interval '6 days', true, now() - interval '6 days'),
  ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'Vikram Mehta (Demo)', 'vikram.demo@example.com',
   1100000, 'With love from all of us.', true, 'paid', now() - interval '5 days', true, now() - interval '5 days'),
  ('d0000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'Kavya Nair (Demo)', 'kavya.demo@example.com',
   210100, null, false, 'paid', now() - interval '4 days', true, now() - interval '4 days'),
  ('d0000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000001', 'Arjun Kapoor (Demo)', 'arjun.demo@example.com',
   100100, 'Pending — must not count', false, 'pending', null, true, now() - interval '10 minutes'),
  ('d0000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000001', 'Meera Joshi (Demo)', 'meera.demo@example.com',
   500100, 'Failed — must not count', false, 'failed', null, true, now() - interval '3 days'),
  ('d0000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000001', 'Rohan Gupta (Demo)', 'rohan.demo@example.com',
   1000100, 'Partially refunded by request', false, 'partially_refunded', now() - interval '3 days', true, now() - interval '3 days'),
  ('d0000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000002', 'Sunita Sharma (Demo)', 'sunita.demo@example.com',
   5100000, 'For your first home — Mummy & Papa', false, 'paid', now() - interval '2 days', true, now() - interval '2 days'),
  ('d0000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000002', 'Deepak Verma (Demo)', 'deepak.demo@example.com',
   2100000, null, false, 'paid', now() - interval '2 days', true, now() - interval '2 days'),
  ('d0000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000004', 'Neha Bansal (Demo)', 'neha.demo@example.com',
   2500000, null, false, 'paid', now() - interval '1 day', true, now() - interval '1 day'),
  ('d0000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000004', 'Karan Malhotra (Demo)', 'karan.demo@example.com',
   2500000, null, false, 'paid', now() - interval '1 day', true, now() - interval '1 day'),
  ('d0000000-0000-4000-8000-000000000011', 'c0000000-0000-4000-8000-000000000004', 'Pooja Reddy (Demo)', 'pooja.demo@example.com',
   2500000, 'Sofa fund complete!', false, 'paid', now() - interval '12 hours', true, now() - interval '12 hours'),
  ('d0000000-0000-4000-8000-000000000012', 'c0000000-0000-4000-8000-000000000005', 'Ananya Iyer (Demo)', 'ananya.demo@example.com',
   250100, null, false, 'paid', now() - interval '6 hours', true, now() - interval '6 hours');

update public.contributions set refunded_amount = 500000 where id = 'd0000000-0000-4000-8000-000000000006';

insert into public.payments (contribution_id, provider, provider_order_id, provider_payment_id, amount, status, method, failure_reason, captured_at, is_test)
select
  c.id,
  'test',
  'test_order_demo_' || right(c.id::text, 3),
  case when c.status = 'pending' then null else 'test_pay_demo_' || right(c.id::text, 3) end,
  c.amount,
  case c.status
    when 'paid' then 'captured'
    when 'partially_refunded' then 'partially_refunded'
    when 'failed' then 'failed'
    else 'created'
  end,
  case when c.status = 'pending' then null else 'upi' end,
  case when c.status = 'failed' then 'Simulated failure (demo)' end,
  c.paid_at,
  true
from public.contributions c
where c.is_test;

insert into public.refunds (payment_id, provider_refund_id, amount, status, reason, processed_at, is_test)
select p.id, 'test_refund_demo_006', 500000, 'processed', 'Guest requested a partial refund (demo)', now() - interval '2 days', true
from public.payments p
where p.contribution_id = 'd0000000-0000-4000-8000-000000000006';

insert into public.payment_events (provider, provider_event_id, event_type, payload, status, processed_at)
values ('test', 'test_evt_demo_001', 'payment.captured', '{"demo": true, "note": "simulated event"}', 'processed', now());

-- -----------------------------------------------------------------------------
-- Gift reservation (raw demo token: "demo-reservation-token-coffee")
-- -----------------------------------------------------------------------------
insert into public.gift_reservations (wishlist_item_id, guest_name, guest_email, status, reservation_token_hash, expires_at)
values (
  'c0000000-0000-4000-8000-000000000003',
  'Farah Ali (Demo)', 'farah.demo@example.com', 'reserved',
  encode(extensions.digest('demo-reservation-token-coffee', 'sha256'), 'hex'),
  now() + interval '5 days'
);

-- -----------------------------------------------------------------------------
-- Notifications
-- -----------------------------------------------------------------------------
insert into public.notifications (wedding_id, recipient_id, type, title, body)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'contribution_received',
   'A new blessing for Living Room Furniture', 'Pooja Reddy (Demo) contributed. Your sofa fund is complete!'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'gift_reserved',
   'Coffee Machine was reserved', 'A guest reserved your Coffee Machine.');
