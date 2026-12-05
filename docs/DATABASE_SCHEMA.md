# EverAfter — Database Schema

> **Update (3 December 2026):** Phases 4–8 are built and tested locally — see `DEVELOPMENT_PROGRESS.md`, `QA_REPORT.md` and, for launch steps, `../MANUAL_SETUP.md`. Sections below marked "Planned" for Phases 4–8 are now implemented as described there.

> **Status: Implemented (Phases 2–3)** in `supabase/migrations/` and verified by `npm run test:db`
> (69 tests on PostgreSQL 16 with a Supabase compatibility shim). Not yet applied to a hosted Supabase project —
> see `DEVELOPMENT_PROGRESS.md`. Transactional payment and reservation functions arrive in Phases 5–6.

## 1. Conventions

- PostgreSQL (Supabase). Primary keys `uuid default gen_random_uuid()`; timestamps `timestamptz not null default now()`.
- **All money is `bigint` paise** with `> 0` checks. ₹1,50,000 = `15000000`.
- Status columns are `text` + `check (... in (...))`.
- `updated_at` is maintained by the shared trigger `private.set_updated_at()`.
- **RLS is enabled on every table.** Privileges are revoked from `anon`/`authenticated` and granted explicitly per table — and per
  column where users must not change sensitive fields.
- Security-definer functions live in the `private` schema (not exposed by the Data API), use `set search_path = ''` and
  fully-qualified names.
- Financial rows are never deleted, amounts are immutable, audit tables are append-only — enforced by triggers that apply even to
  the service role.
- Rows created by the simulated test adapter or seed data carry `is_test = true` (payments with `provider = 'test'` must).

## 2. Migrations

| File                                     | Contents                                                                                                                    |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `20261202120000_foundation.sql`          | `private` schema, trigger helpers, `profiles` (+ auth user trigger), `admin_users`, `is_admin()`                            |
| `20261202120100_weddings.sql`            | `weddings`, `wedding_members`, slug rules, owner-membership trigger, publishing guard, `is_slug_available()`                |
| `20261202120200_wishlist.sql`            | `wishlist_categories` (+ 6 reference rows), `wishlist_items`                                                                |
| `20261202120300_payments.sql`            | `contributions`, `payments`, `payment_status_history`, `payment_events`, `refunds`                                          |
| `20261202120400_reservations.sql`        | `gift_reservations`, one-active-reservation index, item delete guard                                                        |
| `20261202120500_platform.sql`            | `notifications`, `reports`, `admin_actions`, `rate_limits`, `check_rate_limit()`                                            |
| `20261202120600_rls.sql`                 | RLS enablement, privileges, all policies                                                                                    |
| `20261202120700_public_api.sql`          | `get_public_wedding()`, `get_public_wishlist()`                                                                             |
| `20261202120800_storage.sql`             | `wedding-media` bucket and storage policies                                                                                 |
| `20261202200000_couple_experience.sql`   | Shared funding/availability/guest-view helpers; preview, dashboard, statistics and activity reads; reorder; slug suggestion |
| `20261205100000_wedding_invitations.sql` | `wedding_invitations`; invite, revoke, read-by-link and accept functions (partners and editors)                             |

`supabase/seed.sql` — development-only demo data (see §8).

## 3. Entity overview

```mermaid
erDiagram
  profiles ||--o{ weddings : owns
  profiles ||--o{ wedding_members : "is member"
  weddings ||--o{ wedding_members : has
  weddings ||--o{ wishlist_items : has
  wishlist_categories ||--o{ wishlist_items : classifies
  wishlist_items ||--o{ contributions : receives
  contributions ||--o{ payments : "paid via"
  payments ||--o{ payment_status_history : audits
  payments ||--o{ refunds : "refunded by"
  wishlist_items ||--o{ gift_reservations : "reserved via"
  weddings ||--o{ notifications : emits
  weddings ||--o{ reports : "reported in"
  profiles ||--o| admin_users : "may be"
```

## 4. Tables

### profiles

`id` (PK → `auth.users`, cascade) · `full_name` (1–120) · `email` · `avatar_url` · `phone` (E.164) · `status` (`active` \| `suspended`) ·
`suspended_at` · `suspension_reason` · timestamps. Check: `suspended` ⇔ `suspended_at` set.
Created by trigger `on_auth_user_created` from `raw_user_meta_data.full_name`; email kept in sync on change.

### admin_users

`user_id` (PK → profiles) · `role` (`admin` \| `support`) · `created_at`. No client write access; checked by `private.is_admin()`
(which also requires an active profile).

### weddings

| Column                                                                                          | Notes                                                                                                      |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `owner_id`                                                                                      | → profiles (`restrict`)                                                                                    |
| `title`, `partner_one_name`, `partner_two_name`                                                 | names 1–60 chars                                                                                           |
| `slug`                                                                                          | unique; `^[a-z0-9]+(-[a-z0-9]+)*$`, 3–60 chars; reserved words (`admin`, `dashboard`, `login`, …) rejected |
| `cover_image`, `profile_image`, `story` (≤ 2,000), `welcome_message` (≤ 500)                    |                                                                                                            |
| `wedding_date`, `venue`, `city`                                                                 |                                                                                                            |
| `currency`                                                                                      | `INR` only                                                                                                 |
| `status`                                                                                        | `draft` \| `published` \| `archived`; `published_at` stamped on first publish                              |
| `is_public`                                                                                     | public only when `published` **and** `is_public` **and** not suspended **and** owner active                |
| `onboarding_step`                                                                               | 1–7, resumable onboarding                                                                                  |
| `show_date`, `show_venue`, `show_city`                                                          | wedding-detail visibility                                                                                  |
| `show_contributor_names`, `show_contribution_amounts`, `show_guest_messages`, `allow_anonymous` | contribution privacy                                                                                       |
| `allow_search_indexing`                                                                         | default `false` → `noindex`                                                                                |
| `min_contribution`, `max_contribution`                                                          | paise; defaults ₹101 / ₹5,00,000; `max ≥ min`                                                              |
| `suspended_at`, `suspension_reason`                                                             | admin only                                                                                                 |

Indexes: `unique(slug)`, `(owner_id)`, partial `(slug) where published and public`.
Triggers: owner membership created on insert; **editors cannot change `status`, `is_public` or `slug`** (`weddings_guard_publishing`).

### wedding_members

`wedding_id` (cascade) · `user_id` · `role` (`owner` \| `partner` \| `editor`). `unique (wedding_id, user_id)`; one owner per wedding.
Partners and editors join only by accepting an invitation; the owner can remove them and they can leave (RLS); the owner's
row can never be removed.

### wedding_invitations

`wedding_id` (cascade) · `email` (lower-case) · `role` (`partner` \| `editor`) · `token_hash` (SHA-256 hex, unique, **never
granted to API roles**) · `invited_by` · `status` (`pending` \| `accepted` \| `revoked`; "expired" derived from `expires_at`) ·
`expires_at` (+7 days) · `accepted_by` · `accepted_at` · `revoked_at`. Partial unique index: one `pending` invitation per
(wedding, email) — re-inviting revokes the old one. At most 10 people per wedding (members + open invitations). Members can
read their wedding's invitations; all writes go through the functions below.

### wishlist_categories

`slug` (unique) · `name` · `sort_order` · `is_active`. Seeded with the six homepage categories in every environment.

### wishlist_items

`wedding_id` (cascade) · `category_id` (set null) · `item_type` (`cash` \| `physical`) · `title` (1–100) · `description` (≤ 1,000) ·
`image_url` (storage path, site path or https) · `target_amount` · `product_price` · `external_url` (https only) ·
`suggested_amounts bigint[]` (≤ 8, all > 0; default ₹101/501/1,001/2,001/5,001) · `allow_contributions` · `allow_overfunding` ·
`allow_reservation` · `is_public` · `status` (`active` \| `inactive` \| `completed` \| `archived`) · `sort_order`.
Check: cash ⇒ target set, no price/URL/reservation; physical ⇒ price set.
**Delete is blocked when contributions or reservations exist** — archive instead.

### contributions

`wishlist_item_id` (restrict) · `wedding_id` (derived from the item by trigger, never trusted from input) · `guest_name` (1–80) ·
`guest_email` (never public) · `amount` (> 0, immutable) · `message` (≤ 500) · `is_anonymous` · `status`
(`pending` \| `paid` \| `failed` \| `refunded` \| `partially_refunded` \| `expired`) · `fee_amount` (guest convenience fee, 0 ≤ x ≤ amount, immutable, hidden from couples) · `refunded_amount` (0 ≤ x ≤ amount; refunds apply to the gift first) · `is_test` ·
`expires_at` (default +30 min) · `paid_at` (required for paid/refunded states). No deletes.

### payments

`contribution_id` · `provider` (`razorpay` \| `test`) · `provider_order_id` · `provider_payment_id` · `amount` (immutable) · `currency` ·
`status` (`created` \| `authorized` \| `captured` \| `failed` \| `refunded` \| `partially_refunded`) · `method` · `failure_reason` · `is_test` ·
`captured_at`. Unique `(provider, provider_order_id)` and `(provider, provider_payment_id)`; `provider = 'test'` ⇒ `is_test`. No deletes.

### payment_status_history (append-only)

Written **automatically** by trigger on every payment insert/status change: `from_status`, `to_status`, `source`
(`system` \| `checkout_verify` \| `webhook` \| `admin` \| `reconcile`, from `set_config('everafter.status_source', …)`), `provider_event_id`.

### payment_events

`provider` · `provider_event_id` · `event_type` · `payload jsonb` · `status` (`received` \| `processed` \| `ignored` \| `failed`) · `error` ·
`processed_at`. **Unique `(provider, provider_event_id)` = webhook idempotency key.** No deletes.

### refunds

`payment_id` · `provider_refund_id` (unique when set) · `amount` (> 0, immutable) · `status` (`pending` \| `processed` \| `failed`) ·
`reason` · `initiated_by` · `is_test` · `processed_at`. No deletes; `payments.amount` is never edited.

### gift_reservations

`wishlist_item_id` · `wedding_id` (derived) · `guest_name` · `guest_email` · `status` (`reserved` \| `purchased` \| `cancelled` \| `expired`) ·
`reservation_token_hash` (SHA-256 hex, unique) · `expires_at` (default +7 days) · `purchased_at` (guest-confirmed, unverified) · `cancelled_at`.
**Partial unique index: one `reserved`/`purchased` row per item.** Only reservable physical gifts accept reservations.
"Available" is derived (no active, unexpired reservation).

### notifications · reports · admin_actions · rate_limits

- `notifications`: recipient-private; users may only flip `is_read`.
- `reports`: `reason` (`spam` \| `fraud` \| `inappropriate` \| `impersonation` \| `other`), review fields; admin only.
- `admin_actions`: append-only record of every admin decision.
- `rate_limits`: fixed-window counters used by `check_rate_limit(key, limit, window_seconds)` (service role only).

## 5. Functions

| Function                                                                                                                                                                                                         | Who may call        | Purpose                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public.get_public_wedding(slug)`                                                                                                                                                                                | anon, authenticated | Public-safe wedding fields; date/venue/city only when shown                                                                                                                                                                                                         |
| `public.get_public_wishlist(wedding_id)`                                                                                                                                                                         | anon, authenticated | Active/completed public items with funding from **paid + partially refunded contributions, net of refunds**; `raised_amount` only if amounts are public, `contributor_count` (distinct guests) only if names are public, `funded_percent` always; gift availability |
| `public.is_slug_available(slug)`                                                                                                                                                                                 | authenticated       | Onboarding slug check                                                                                                                                                                                                                                               |
| `public.first_available_slug(candidates[])`                                                                                                                                                                      | authenticated       | First valid, unreserved, unused slug from ≤ 20 ordered candidates (onboarding)                                                                                                                                                                                      |
| `public.get_wedding_preview(id)`, `public.get_wishlist_preview(id)`                                                                                                                                              | members             | Exactly the guest view (privacy applied) for any status, including drafts                                                                                                                                                                                           |
| `public.get_dashboard_wishlist(id)`                                                                                                                                                                              | members             | Every item (hidden/archived too) with unmasked verified funding, contributor count, availability and `has_history` (archive-only)                                                                                                                                   |
| `public.get_wedding_stats(id)`                                                                                                                                                                                   | members             | Overview figures from verified rows: total raised (net of refunds), contributions, distinct contributors, items, dreams funded, remaining (open dreams), gifts reserved/purchased, `includes_test_data`                                                             |
| `public.get_wedding_activity(id, limit ≤ 50)`                                                                                                                                                                    | members             | Recent verified contributions and active reservations, newest first                                                                                                                                                                                                 |
| `public.reorder_wishlist_items(id, item_ids[])`                                                                                                                                                                  | members (invoker)   | Sets `sort_order` in one statement under RLS; all-or-nothing (`P0002` if any id is foreign/unknown, `22023` for duplicates)                                                                                                                                         |
| `private.wishlist_funding`, `private.gift_availability`, `private.wedding_public_view`, `private.wishlist_public_view`                                                                                           | internal            | Single definitions shared by the guest API, the preview and the dashboard                                                                                                                                                                                           |
| `public.check_rate_limit(key, limit, window)`                                                                                                                                                                    | service role        | Rate limiting                                                                                                                                                                                                                                                       |
| `public.create_wedding_invitation(id, wedding_id, email, role, token_hash)`, `public.revoke_wedding_invitation(id)`                                                                                              | owner               | Invite (outcomes `created` \| `not_allowed` \| `already_member` \| `limit_reached`; row-locks the wedding so the limit holds) and cancel                                                                                                                            |
| `public.get_wedding_invitation(token_hash)`                                                                                                                                                                      | anon, authenticated | What the link holder may see: couple names, role, invited email, inviter's first name, status                                                                                                                                                                       |
| `public.accept_wedding_invitation(token_hash)`                                                                                                                                                                   | authenticated       | Joins as the invited role only if the signed-in account's email matches and the invitation is open (`accepted` \| `already_member` \| `wrong_account` \| `expired` \| `revoked` \| `used` \| `not_found` \| `not_allowed`)                                          |
| `private.is_admin()`, `private.is_wedding_member(id, roles)`, `private.current_user_is_active()`, `private.shares_wedding_with(id)`, `private.is_wedding_publicly_visible(id)`, `private.can_manage_media(name)` | used by policies    | Authorisation helpers                                                                                                                                                                                                                                               |
| _Phase 5:_ `create_pending_contribution`, `apply_payment_event`, `record_refund`                                                                                                                                 | service role        | Atomic money movement                                                                                                                                                                                                                                               |
| _Phase 6:_ `create_gift_reservation`, `confirm_reservation_purchase`, `cancel_reservation`, `expire_stale_records`                                                                                               | service role        | Reservation workflow                                                                                                                                                                                                                                                |

## 6. Row Level Security and privileges

| Table                                                     | anon         | authenticated (own data)                                 | wedding member                                                      | admin                                |
| --------------------------------------------------------- | ------------ | -------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------ |
| profiles                                                  | —            | read own; update `full_name`, `avatar_url`, `phone` only | read co-members                                                     | read all                             |
| admin_users                                               | —            | read own row                                             | —                                                                   | read all                             |
| weddings                                                  | — (RPC only) | insert own drafts (no `status`/suspension columns)       | read; update content; owners/partners publish; owners delete drafts | read all                             |
| wedding_members                                           | —            | —                                                        | read; owner adds/removes non-owners; members may leave              | read all                             |
| wishlist_categories                                       | read active  | read active                                              | —                                                                   | insert/update                        |
| wishlist_items                                            | — (RPC only) | —                                                        | full CRUD (no moving between weddings or changing type)             | read all                             |
| contributions                                             | —            | —                                                        | read own wedding's                                                  | read all                             |
| payments, payment_status_history, payment_events, refunds | —            | —                                                        | —                                                                   | read                                 |
| gift_reservations                                         | —            | —                                                        | read (token hash column **not granted**)                            | read                                 |
| notifications                                             | —            | read own; update `is_read`                               | —                                                                   | —                                    |
| reports, admin_actions                                    | —            | —                                                        | —                                                                   | read (reports: update review fields) |
| rate_limits                                               | —            | —                                                        | —                                                                   | —                                    |

All writes to financial tables and reservations happen server-side with the secret key, inside functions that enforce the
business rules. Suspended accounts lose member and admin access immediately.

> **Using the API:** `select *` on `gift_reservations` fails for signed-in users because `reservation_token_hash` is not granted —
> always list columns explicitly.

## 7. Storage

Bucket `wedding-media` (public read by exact URL, 8 MiB, JPEG/PNG/WebP/AVIF).
`weddings/<wedding_id>/…` — writable/listable by that wedding's members; `users/<user_id>/…` — by that user only.
Draft-wedding media is unlisted but reachable by exact (random) URL; switch to a private bucket with signed URLs if stricter
privacy is required.

## 8. Seed data (development only)

`supabase/seed.sql` creates four demo logins (`*.demo@example.com`, password `EverAfterDemo1`), the published
"Rahul & Priya" wedding with the brief's five wishlist items, a draft "Aisha & Kabir" wedding, simulated contributions in every
status (paid, pending, failed, partially refunded), payments, a refund, a webhook event, a gift reservation and notifications.
Everything is labelled "(Demo)" and flagged `is_test`.

## 9. Verification

`npm run db:start && npm run test:db` builds a fresh database from the migrations and runs 69 tests covering public visibility,
privacy settings, funding rules, cross-user isolation, column privileges, editor restrictions, slug rules, amount validation,
financial immutability, audit history, webhook idempotency, double-reservation prevention, admin access, storage folders, rate
limits, and (Phase 3) preview parity with the guest view, member-only dashboard reads, statistics from verified rows only,
activity, atomic reordering and slug suggestions.
