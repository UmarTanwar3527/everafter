# EverAfter — Database Schema

> **Status: Design (Phase 2 will implement it as SQL migrations in `supabase/migrations/`).**
> When migrations land, this document is updated to match them exactly. Where the design extends the
> brief (§15), the reason is noted.

## 1. Conventions

- PostgreSQL on Supabase. Primary keys `uuid default gen_random_uuid()`.
- All timestamps `timestamptz not null default now()`; `updated_at` maintained by a shared trigger `set_updated_at()`.
- **All money is `bigint` paise** with `check (amount > 0)` style constraints. ₹1,50,000 = `15000000`.
- Status columns are `text` + `check (status in (...))` (easier to evolve than enums in migrations).
- Every table has **RLS enabled**; default is deny. Sensitive tables have **no** policies for `anon`.
- Security-definer functions use `set search_path = ''` and fully-qualified names.
- Financial rows are never deleted. Status changes are append-only in history tables.
- Every row created by seed data or the test payment adapter carries `is_test = true`.

## 2. Entity overview

```mermaid
erDiagram
  profiles ||--o{ weddings : owns
  profiles ||--o{ wedding_members : "is member"
  weddings ||--o{ wedding_members : has
  weddings ||--o{ wishlist_items : has
  wishlist_categories ||--o{ wishlist_items : classifies
  wishlist_items ||--o{ contributions : receives
  contributions ||--o{ payments : "paid via"
  payments ||--o{ refunds : "refunded by"
  payments ||--o{ payment_status_history : audits
  wishlist_items ||--o{ gift_reservations : "reserved via"
  weddings ||--o{ notifications : emits
  weddings ||--o{ reports : "reported in"
  profiles ||--o| admin_users : "may be"
```

## 3. Tables

### profiles

| Column                  | Type        | Notes                                                      |
| ----------------------- | ----------- | ---------------------------------------------------------- |
| id                      | uuid PK     | `references auth.users(id) on delete cascade`              |
| full_name               | text        | `check (char_length(full_name) <= 120)`                    |
| email                   | text        | copied from `auth.users` by trigger; not publicly readable |
| avatar_url              | text        |                                                            |
| phone                   | text        | optional, E.164 check                                      |
| status                  | text        | `active` \| `suspended` (extension: admin suspension)      |
| created_at / updated_at | timestamptz |                                                            |

Created by trigger `handle_new_user()` on `auth.users` insert.

### admin_users _(extension — role-based admin auth)_

| Column     | Type        | Notes                |
| ---------- | ----------- | -------------------- |
| user_id    | uuid PK     | references profiles  |
| role       | text        | `admin` \| `support` |
| created_at | timestamptz |                      |

No policies for regular users. Managed only with the secret key / SQL. Checked by `is_admin()` (security definer).

### weddings

| Column                             | Type            | Notes                                                                                                      |
| ---------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------- |
| id                                 | uuid PK         |                                                                                                            |
| owner_id                           | uuid            | references profiles                                                                                        |
| title                              | text            | page title                                                                                                 |
| partner_one_name, partner_two_name | text            | `check` lengths 1–60                                                                                       |
| slug                               | text **unique** | `check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60)`; reserved words blocked |
| cover_image, profile_image         | text            | storage object paths                                                                                       |
| story                              | text            | ≤ 2,000 chars                                                                                              |
| welcome_message                    | text            | hero personal message _(extension)_                                                                        |
| wedding_date                       | date            |                                                                                                            |
| venue, city                        | text            |                                                                                                            |
| currency                           | text            | default `'INR'`, `check (currency = 'INR')` for MVP                                                        |
| status                             | text            | `draft` \| `published` \| `archived`                                                                       |
| is_public                          | boolean         | default `false`; public only when `status='published' and is_public and suspended_at is null`              |
| onboarding_step                    | smallint        | resume onboarding (1–7) _(extension)_                                                                      |
| show_date, show_venue, show_city   | boolean         | publish wedding details only if chosen _(brief §11)_                                                       |
| show_contributor_names             | boolean         | default `true`                                                                                             |
| show_contribution_amounts          | boolean         | default `false`                                                                                            |
| show_guest_messages                | boolean         | default `false`                                                                                            |
| allow_anonymous                    | boolean         | default `true`                                                                                             |
| allow_search_indexing              | boolean         | default `false` → `noindex` _(brief §25)_                                                                  |
| min_contribution, max_contribution | bigint          | paise; defaults ₹101 / ₹5,00,000; `check (min > 0 and max >= min)`                                         |
| published_at, suspended_at         | timestamptz     |                                                                                                            |
| suspension_reason                  | text            | admin only                                                                                                 |
| created_at / updated_at            | timestamptz     |                                                                                                            |

Indexes: `unique(slug)`, `(owner_id)`, partial `(status) where status = 'published'`.

### wedding_members

| Column     | Type        | Notes                                 |
| ---------- | ----------- | ------------------------------------- |
| id         | uuid PK     |                                       |
| wedding_id | uuid        | references weddings on delete cascade |
| user_id    | uuid        | references profiles                   |
| role       | text        | `owner` \| `partner` \| `editor`      |
| created_at | timestamptz |                                       |

`unique (wedding_id, user_id)`. Owner row created in the same transaction as the wedding.

### wishlist_categories _(extension — admin-managed categories, brief §17)_

| Column     | Type        | Notes                     |
| ---------- | ----------- | ------------------------- |
| id         | uuid PK     |                           |
| slug       | text unique | e.g. `honeymoon-travel`   |
| name       | text        | e.g. _Honeymoon & Travel_ |
| sort_order | int         |                           |
| is_active  | boolean     |                           |

Seeded with the six homepage categories. Public read; admin write.

### wishlist_items

| Column                  | Type        | Notes                                                               |
| ----------------------- | ----------- | ------------------------------------------------------------------- |
| id                      | uuid PK     |                                                                     |
| wedding_id              | uuid        | references weddings                                                 |
| category_id             | uuid        | references wishlist_categories (brief's `category TEXT` normalised) |
| item_type               | text        | `cash` \| `physical`                                                |
| title                   | text        | 1–100 chars                                                         |
| description             | text        | ≤ 1,000 chars                                                       |
| image_url               | text        | storage path or vetted URL                                          |
| target_amount           | bigint      | **required for `cash`**, `> 0`                                      |
| product_price           | bigint      | **required for `physical`**, `> 0`                                  |
| external_url            | text        | physical only; `https://` check                                     |
| suggested_amounts       | bigint[]    | default `{10100,50100,100100,200100,500100}`                        |
| allow_contributions     | boolean     | cash: default `true`; physical: optional cash contributions         |
| allow_overfunding       | boolean     | default `false`                                                     |
| allow_reservation       | boolean     | physical only                                                       |
| is_public               | boolean     | visibility                                                          |
| status                  | text        | `active` \| `inactive` \| `completed` \| `archived`                 |
| sort_order              | int         |                                                                     |
| created_at / updated_at | timestamptz |                                                                     |

Check: `(item_type = 'cash' and target_amount is not null) or (item_type = 'physical' and product_price is not null)`.
Indexes: `(wedding_id, sort_order)`, `(wedding_id, status)`.
Delete is blocked by trigger when contributions, payments or reservations exist → archive instead.

### contributions

| Column                  | Type        | Notes                                                                              |
| ----------------------- | ----------- | ---------------------------------------------------------------------------------- |
| id                      | uuid PK     |                                                                                    |
| wishlist_item_id        | uuid        | references wishlist_items                                                          |
| wedding_id              | uuid        | denormalised for RLS + reporting _(extension)_; set by the creating function       |
| guest_name              | text        | 1–80 chars                                                                         |
| guest_email             | text        | **never public**                                                                   |
| amount                  | bigint      | `> 0` paise                                                                        |
| message                 | text        | ≤ 500 chars                                                                        |
| is_anonymous            | boolean     |                                                                                    |
| status                  | text        | `pending` \| `paid` \| `failed` \| `refunded` \| `partially_refunded` \| `expired` |
| refunded_amount         | bigint      | default 0, `<= amount`; maintained from `refunds`                                  |
| is_test                 | boolean     | test-adapter / seed rows                                                           |
| paid_at                 | timestamptz |                                                                                    |
| created_at / updated_at | timestamptz |                                                                                    |

Indexes: `(wishlist_item_id, status)`, `(wedding_id, created_at desc)`, partial `(created_at) where status = 'pending'` (expiry sweep).
**No `anon` access.** Inserts only through `create_pending_contribution()`.

### payments

| Column                  | Type        | Notes                                                                                     |
| ----------------------- | ----------- | ----------------------------------------------------------------------------------------- |
| id                      | uuid PK     |                                                                                           |
| contribution_id         | uuid        | references contributions                                                                  |
| provider                | text        | `razorpay` \| `test`                                                                      |
| provider_order_id       | text        | unique per provider                                                                       |
| provider_payment_id     | text        | unique per provider (nullable until captured)                                             |
| amount                  | bigint      | original amount — **never overwritten**                                                   |
| currency                | text        | `INR`                                                                                     |
| status                  | text        | `created` \| `authorized` \| `captured` \| `failed` \| `refunded` \| `partially_refunded` |
| method                  | text        | card / upi / netbanking (from provider)                                                   |
| failure_reason          | text        |                                                                                           |
| is_test                 | boolean     |                                                                                           |
| captured_at             | timestamptz |                                                                                           |
| created_at / updated_at | timestamptz |                                                                                           |

`unique (provider, provider_order_id)`, `unique (provider, provider_payment_id)`.

### payment_status_history _(extension — auditable status changes)_

`id, payment_id, from_status, to_status, source ('checkout_verify' | 'webhook' | 'admin' | 'reconcile'), provider_event_id, created_at`. Insert-only.

### payment_events

| Column            | Type        | Notes                                              |
| ----------------- | ----------- | -------------------------------------------------- |
| id                | uuid PK     |                                                    |
| provider          | text        |                                                    |
| provider_event_id | text        | **unique** — webhook idempotency key               |
| event_type        | text        | e.g. `payment.captured`                            |
| payload           | jsonb       | raw webhook body — **admin/service only**          |
| status            | text        | `received` \| `processed` \| `ignored` \| `failed` |
| error             | text        |                                                    |
| processed_at      | timestamptz |                                                    |
| created_at        | timestamptz |                                                    |

### refunds _(extension — refund ledger, brief §15 "Additional financial architecture")_

`id, payment_id, provider_refund_id unique, amount bigint > 0, status ('pending' | 'processed' | 'failed'), reason, initiated_by, created_at, processed_at`.
Sum of processed refunds per payment `<=` payment amount (enforced in `record_refund()`).

### gift_reservations

| Column                  | Type        | Notes                                                                      |
| ----------------------- | ----------- | -------------------------------------------------------------------------- |
| id                      | uuid PK     |                                                                            |
| wishlist_item_id        | uuid        | references wishlist_items                                                  |
| wedding_id              | uuid        | denormalised _(extension)_                                                 |
| guest_name, guest_email | text        | email never public                                                         |
| status                  | text        | `reserved` \| `purchased` \| `cancelled` \| `expired`                      |
| reservation_token_hash  | text        | SHA-256 of a 32-byte random token; raw token only ever in the guest's link |
| expires_at              | timestamptz | default `now() + interval '7 days'` (configurable)                         |
| purchased_at            | timestamptz | guest-confirmed, **unverified**                                            |
| created_at / updated_at | timestamptz |                                                                            |

**Partial unique index** `unique (wishlist_item_id) where status in ('reserved','purchased')` — at most one active
reservation per gift, enforced by the database. `available` is derived (no active reservation), not stored.

### notifications

`id, wedding_id, recipient_id, type, title, body, is_read default false, created_at`. Index `(recipient_id, is_read, created_at desc)`.

### reports

`id, wedding_id, reporter_email, reason ('spam' | 'fraud' | 'inappropriate' | 'other'), description, status ('open' | 'reviewing' | 'actioned' | 'dismissed'), reviewed_by, reviewed_at, resolution_notes, created_at`.

### admin_actions _(extension — record admin decisions, brief §17)_

`id, admin_id, action, target_type, target_id, reason, metadata jsonb, created_at`. Insert-only.

### rate_limits _(extension — API rate limiting without extra infrastructure)_

`key text, window_start timestamptz, count int, primary key (key, window_start)`; keys are hashed (IP + route).

## 4. Functions (security definer, `search_path = ''`)

| Function                                                                      | Called by                              | Guarantees                                                                                                                                                  |
| ----------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `is_admin()`                                                                  | RLS policies, DAL                      | Reads `admin_users` for `auth.uid()`                                                                                                                        |
| `is_wedding_member(wedding_id, roles[])`                                      | RLS policies                           | Membership check                                                                                                                                            |
| `create_pending_contribution(item_id, amount, guest…)`                        | Contribution action (secret key)       | Locks item row (`for update`), validates wedding published, item active/public, amount within limits, overfunding rule against `paid + pending-not-expired` |
| `apply_payment_event(provider, event_id, type, payload, …)`                   | Webhook handler                        | Inserts `payment_events` (unique → idempotent), legal status transitions only, writes history, marks contribution `paid`/`failed`                           |
| `record_refund(payment_id, provider_refund_id, amount, …)`                    | Webhook / admin                        | Ledger insert, never edits `payments.amount`, updates `refunded_amount` and status                                                                          |
| `create_gift_reservation(item_id, guest…, token_hash)`                        | Reservation action                     | Relies on partial unique index; expires stale reservations first                                                                                            |
| `confirm_reservation_purchase(token_hash)` / `cancel_reservation(token_hash)` | Reservation endpoints                  | Token-hash match, state guard                                                                                                                               |
| `expire_stale_records()`                                                      | Scheduled job (pg_cron or Vercel Cron) | Expires reservations and abandoned pending contributions                                                                                                    |
| `get_public_wedding(slug)`                                                    | Public page                            | Returns only public columns of a published, public, non-suspended wedding                                                                                   |
| `get_public_wishlist(wedding_id)`                                             | Public page                            | Active public items + funding aggregates from `paid` rows; contributor names/amounts/messages only as the wedding's privacy settings allow                  |
| `check_rate_limit(key, limit, window)`                                        | Public endpoints                       | Fixed-window counter                                                                                                                                        |

## 5. Row Level Security summary

| Table                                     | anon                                     | authenticated user          | wedding member                                               | admin                                        |
| ----------------------------------------- | ---------------------------------------- | --------------------------- | ------------------------------------------------------------ | -------------------------------------------- |
| profiles                                  | —                                        | read/update **own** row     | —                                                            | read all (via admin client)                  |
| weddings                                  | — (public data via `get_public_wedding`) | insert as owner             | read/update own wedding; owners publish                      | read all, suspend                            |
| wedding_members                           | —                                        | —                           | read members of own wedding; owner manages                   | read all                                     |
| wishlist_categories                       | read active                              | read active                 | read active                                                  | full                                         |
| wishlist_items                            | — (public via RPC)                       | —                           | full CRUD on own wedding's items (delete guarded by trigger) | read all                                     |
| contributions                             | **none**                                 | none                        | read rows for own wedding (dashboard), no write              | read all                                     |
| payments, payment_status_history, refunds | none                                     | none                        | none (dashboard uses aggregates)                             | read all                                     |
| payment_events                            | none                                     | none                        | none                                                         | read all (raw payloads restricted to admins) |
| gift_reservations                         | none (token RPCs only)                   | none                        | read rows for own wedding                                    | read all                                     |
| notifications                             | —                                        | read/update own (`is_read`) | —                                                            | —                                            |
| reports                                   | insert via rate-limited action only      | —                           | —                                                            | full                                         |
| admin_users, admin_actions, rate_limits   | none                                     | none                        | none                                                         | read (writes via secret key)                 |

Full policy SQL and the rationale for each will be documented in [`SECURITY.md`](./SECURITY.md) once migrations exist,
and covered by automated RLS tests.

## 6. Storage

| Bucket          | Access                                                                                | Notes                                                                                     |
| --------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `wedding-media` | Public read by object URL; write only by wedding members to `weddings/<wedding_id>/…` | Random UUID object names; JPEG/PNG/WebP/AVIF only; ≤ 8 MB; images served via `next/image` |

Draft-wedding images are unlisted but reachable by exact URL (unguessable keys). If stricter privacy is
required, switch to a private bucket with signed URLs (trade-off: no CDN caching of signed URLs).
