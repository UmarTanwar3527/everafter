# EverAfter — API Documentation

> **Update (3 December 2026):** Phases 4–8 are built and tested locally — see `DEVELOPMENT_PROGRESS.md`, `QA_REPORT.md` and, for launch steps, `../MANUAL_SETUP.md`. Sections below marked "Planned" for Phases 4–8 are now implemented as described there.

> **Status:** Authentication (§1a–1b), the database API (§1c) and the couple's Server Actions (§2–3) are implemented
> (Phases 2–3). §4 onwards is design, marked with its target phase, and will be updated when implemented.

## 1. Conventions

- **Server Actions** handle form mutations from our own UI (CSRF-protected by Next.js, progressive enhancement).
- **Route Handlers** (`src/app/api/**/route.ts`) handle webhooks, polling and JSON endpoints that other clients may call.
- Both call the same functions in `src/features/*` — business logic is never duplicated per transport.
- Every input is validated with Zod; every mutation checks auth/ownership in the Data Access Layer first.
- Amounts are integers in **paise**.

### Response envelope

```jsonc
// success
{ "ok": true, "data": { /* … */ } }
// failure
{ "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "fields": { "amount": ["Minimum is ₹101"] } } }
```

| HTTP | `code`                | Meaning                                                                  |
| ---- | --------------------- | ------------------------------------------------------------------------ |
| 400  | `VALIDATION_ERROR`    | Zod failure; `fields` populated                                          |
| 401  | `UNAUTHENTICATED`     | No session                                                               |
| 403  | `FORBIDDEN`           | Session lacks permission (also used for suspended accounts)              |
| 404  | `NOT_FOUND`           | Missing **or not visible to caller** (no existence leaks)                |
| 409  | `CONFLICT`            | Slug taken, gift already reserved, overfunding, illegal state transition |
| 429  | `RATE_LIMITED`        | Includes `Retry-After` header                                            |
| 503  | `SERVICE_UNAVAILABLE` | Integration not configured (e.g. payments disabled)                      |
| 500  | `INTERNAL_ERROR`      | Logged with a correlation id; no internals leaked                        |

## 1a. Authentication Server Actions — built (Phase 2)

Defined in `src/features/auth/actions.ts`. Each re-validates input with the shared Zod schemas
(`src/features/auth/schemas.ts`) and calls the `AuthService` (`src/features/auth/service.ts`): Supabase Auth when configured,
otherwise every call returns `SERVICE_UNAVAILABLE` ("Accounts aren't open yet…").

| Action                     | Input                                                    | Success                                                              | Notable failures                                                                         |
| -------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `registerAction`           | `{ fullName, email, password, confirmPassword }`         | `ok` — the same whether or not the email already exists              | `VALIDATION_ERROR` (fields), `RATE_LIMITED`                                              |
| `loginAction`              | `{ email, password }`, `next?`                           | `{ redirectTo }` — `next` sanitised to a same-site path, default `/` | `UNAUTHENTICATED` ("Email or password is incorrect."), `FORBIDDEN` (email not confirmed) |
| `forgotPasswordAction`     | `{ email }`                                              | `ok` — always, unless rate-limited                                   | `RATE_LIMITED`                                                                           |
| `resendVerificationAction` | `{ email }`                                              | `ok` — always, unless rate-limited                                   | `RATE_LIMITED`                                                                           |
| `resetPasswordAction`      | `{ password, confirmPassword }` (needs recovery session) | `ok`                                                                 | `UNAUTHENTICATED` (link expired), `VALIDATION_ERROR` (weak/reused password)              |
| `signOutAction`            | —                                                        | redirects to `/`                                                     | —                                                                                        |
| `googleSignInAction`       | `next?`                                                  | `{ url }` — the Google consent URL for the browser to follow         | `SERVICE_UNAVAILABLE` unless `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`                      |

`loginAction` now continues to `/dashboard` by default (the dashboard sends couples without a wedding to onboarding).
Account actions (`src/features/account/actions.ts`): `updateProfileAction({ fullName })`, `sendPasswordResetAction()` (emails
the signed-in user's own address).

## 1b. Authentication routes — built (Phase 2)

| Method | Path                                               | Purpose                                                                                                               |
| ------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| GET    | `/auth/confirm?token_hash=…&type=…&next=…`         | Completes email confirmation, recovery and email change (`verifyOtp`). Recovery always continues to `/reset-password` |
| GET    | `/auth/confirm?code=…` and `/auth/callback?code=…` | Completes PKCE links and OAuth (`exchangeCodeForSession`)                                                             |

Both redirect to the sanitised `next` path on success, or to `/login?error=link_invalid` (bad/expired link) or
`/login?error=auth_unavailable` (Supabase not configured).

## 1c. Database read API (Supabase RPC) — built (Phase 2)

Called with `supabase.rpc(name, args)`; definitions in `supabase/migrations/20261202120700_public_api.sql` and `…0100_weddings.sql`.

| Function                                                         | Caller               | Returns                                                                                                                                                          |
| ---------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_public_wedding({ p_slug })`                                 | anon / authenticated | 0–1 rows of public-safe wedding fields (`wedding_date`, `venue`, `city` null unless shown)                                                                       |
| `get_public_wishlist({ p_wedding_id })`                          | anon / authenticated | Public items with `raised_amount` (null when amounts are private), `funded_percent`, `contributor_count` (null when names are private), `availability` for gifts |
| `is_slug_available({ p_slug })`                                  | authenticated        | `boolean`                                                                                                                                                        |
| `first_available_slug({ p_candidates })`                         | authenticated        | First available slug of ≤ 20 candidates, or `null`                                                                                                               |
| `get_wedding_preview` / `get_wishlist_preview({ p_wedding_id })` | members              | Same shape as the public functions, for any status — the couple's preview                                                                                        |
| `get_dashboard_wishlist({ p_wedding_id })`                       | members              | All items with `raised_amount`, `contributor_count`, `availability`, `has_history`                                                                               |
| `get_wedding_stats({ p_wedding_id })`                            | members              | One row of overview figures (see `DATABASE_SCHEMA.md` §5)                                                                                                        |
| `get_wedding_activity({ p_wedding_id, p_limit })`                | members              | Recent verified contributions and active reservations                                                                                                            |
| `reorder_wishlist_items({ p_wedding_id, p_item_ids })`           | members              | Number of items reordered; errors `P0002` (stale/foreign ids) or `22023` (duplicates)                                                                            |
| `check_rate_limit({ p_key, p_limit, p_window_seconds })`         | service role only    | `boolean` (true = allowed)                                                                                                                                       |

## 2. Weddings — built (Phase 3)

Server Actions in `src/features/weddings/actions.ts`. Every action re-validates with the shared Zod schema
(`src/features/weddings/schemas.ts`), authorises with `authoriseUser()`/`authoriseWedding()` (the wedding is always derived from
the session, never taken from the client), applies the rules in `service.ts`, and calls `refresh()` on success.
Onboarding actions return `{ next }`, the path of the following step.

| Action                     | Input                                                               | Success                                                                                           | Notable failures                                                                                    |
| -------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `saveCoupleAction`         | `{ partnerOneName, partnerTwoName, profileImage }`                  | `{ next: "/onboarding/details" }` — creates the draft wedding (slug from the names) or updates it | `VALIDATION_ERROR` (incl. a photo path the user doesn't own), `CONFLICT` (no address after retries) |
| `saveDetailsAction`        | `{ weddingDate: "YYYY-MM-DD" \| "", city, venue, story }`           | `{ next }`                                                                                        | `VALIDATION_ERROR`, `NOT_FOUND` (no wedding)                                                        |
| `saveCustomisationAction`  | `{ title, welcomeMessage, coverImage }`                             | `{ next }`                                                                                        | `VALIDATION_ERROR`                                                                                  |
| `continueOnboardingAction` | `5 \| 6`                                                            | `{ next }`                                                                                        | `CONFLICT` (step 5 with no items)                                                                   |
| `savePrivacyAction`        | 8 booleans + `{ minContribution, maxContribution }` in whole rupees | `ok`                                                                                              | `VALIDATION_ERROR` (outside ₹101–₹5,00,000, max < min)                                              |
| `checkSlugAction`          | `slug`                                                              | `{ status: "current" \| "available" \| "taken" \| "invalid" }`                                    | `RATE_LIMITED` (60/min per user)                                                                    |
| `changeSlugAction`         | `{ slug }`                                                          | `{ slug }`                                                                                        | `FORBIDDEN` (editors), `CONFLICT` (`fields.slug`)                                                   |
| `publishWeddingAction`     | —                                                                   | `ok`                                                                                              | `FORBIDDEN` (editor, unconfirmed email, suspended page), `CONFLICT` (no active visible item)        |
| `unpublishWeddingAction`   | —                                                                   | `ok` (page back to draft)                                                                         | `FORBIDDEN` (editors)                                                                               |

Photos: `uploadImageAction(formData{ file })` in `src/features/media/actions.ts` → `{ path, url }`. JPEG/PNG/WebP/AVIF by file
signature, ≤ 4 MiB, 40 uploads/hour per user. Stored under `weddings/<id>/` (or `users/<id>/` before the wedding exists).

Public page: `GET /w/[slug]` renders the published page via `get_public_wedding` / `get_public_wishlist` (anonymous client).
The JSON endpoint `GET /api/weddings/[slug]` remains planned for Phase 4.

## 2a. Wedding team — built (5 December 2026)

Server Actions in `src/features/members/actions.ts`; rules in `service.ts`; schema in `schemas.ts`. The wedding always comes
from the session. Invitation links are `/invite/<token>`, where the token is HMAC(`APP_SECRET`, `invitation:<id>`); only its
SHA-256 is stored.

| Action                   | Input                                    | Success                                                                        | Notable failures                                                                                                                |
| ------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `inviteMemberAction`     | `{ email, role: "partner" \| "editor" }` | `{ url, expiresAt, emailed }` — `emailed` is false when email isn't configured | `FORBIDDEN` (not the owner), `CONFLICT` (already a member — `fields.email`; 10-person limit), `RATE_LIMITED` (20/hour per user) |
| `revokeInvitationAction` | invitation id                            | `ok`                                                                           | `FORBIDDEN`, `CONFLICT` (already accepted/cancelled), `NOT_FOUND`                                                               |
| `removeMemberAction`     | member id                                | `ok`                                                                           | `FORBIDDEN` (not the owner), `NOT_FOUND` (incl. the owner's own row)                                                            |
| `leaveWeddingAction`     | —                                        | `{ next: "/dashboard" }`                                                       | `FORBIDDEN` (the owner can't leave)                                                                                             |
| `acceptInvitationAction` | link token                               | `{ next: "/dashboard" }` — the dashboard switches to that wedding              | `FORBIDDEN` (`wrong_account`, suspended), `CONFLICT` (expired, cancelled, used), `NOT_FOUND`                                    |
| `switchWeddingAction`    | wedding id                               | `ok` — remembered in the `everafter_wedding` cookie                            | `NOT_FOUND` (not a member)                                                                                                      |

The `everafter_wedding` cookie (HttpOnly, SameSite=Lax) is only a preference: the dashboard picks from the user's own
memberships and falls back to the one with the most rights. `registerAction(input, next?)` now accepts a sanitised `next`
(used to return to an invitation after sign-up and after email confirmation).

## 3. Wishlist — built (Phase 3)

Server Actions in `src/features/wishlist/actions.ts`; schemas in `src/features/wishlist/schemas.ts`.

| Action                        | Input                                                           | Success                                                                            | Notable failures                                                                                                   |
| ----------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `saveWishlistItemAction`      | Item (discriminated on `itemType`) + `{ itemId?, onboarding? }` | `{ itemId }`                                                                       | `VALIDATION_ERROR` (amounts, https link, photo path, suggestions outside limits), `NOT_FOUND`, type change refused |
| `setWishlistItemStatusAction` | `id, "active" \| "inactive" \| "completed" \| "archived"`       | `ok`                                                                               | `NOT_FOUND`                                                                                                        |
| `removeWishlistItemAction`    | `id`                                                            | `{ outcome: "deleted" \| "archived" }` — archives when money or reservations exist | `NOT_FOUND`                                                                                                        |
| `reorderWishlistAction`       | `id[]` in display order (1–500)                                 | `ok`                                                                               | `CONFLICT` (list changed meanwhile)                                                                                |

Item request (cash dream):

```json
{
  "itemType": "cash",
  "title": "Singapore Honeymoon",
  "description": "",
  "categoryId": "",
  "imageUrl": "weddings/<wedding-id>/<uuid>.webp",
  "isPublic": true,
  "suggestedAmounts": ["101", "501", "1001"],
  "targetAmount": "1,50,000",
  "allowContributions": true,
  "allowOverfunding": false
}
```

Physical gifts send `productPrice`, `externalUrl` (https only), `allowReservation`, `allowContributions` instead of
`targetAmount`/`allowOverfunding`. Amounts are whole rupees as typed; the server converts them to paise.

`GET /api/wishlist/[id]` (public JSON) remains planned for Phase 4.

## 4. Contributions — Phase 4/5

| Method | Path                             | Auth                       | Purpose                                                                     |
| ------ | -------------------------------- | -------------------------- | --------------------------------------------------------------------------- |
| POST   | `/api/contributions`             | Public, rate-limited       | Create pending contribution + provider order; returns checkout payload      |
| GET    | `/api/contributions/[id]/status` | Public with unguessable id | `{ status: "pending" \| "paid" \| "failed" \| "expired", isTest }` — no PII |

`POST /api/contributions` request → response:

```jsonc
// request
{ "wishlistItemId": "uuid", "amount": 501000, "guestName": "Ananya", "guestEmail": "ananya@example.com", "message": "…", "isAnonymous": false }
// 200
{ "ok": true, "data": { "contributionId": "uuid", "checkout": { "provider": "razorpay", "orderId": "order_…", "amount": 501000, "currency": "INR", "keyId": "rzp_test_…" } } }
// 409 when it would overfund
{ "ok": false, "error": { "code": "CONFLICT", "message": "Only ₹12,000 remains for this dream", "details": { "remaining": 1200000 } } }
```

## 5. Payments — Phase 5

| Method | Path                         | Auth                                               | Purpose                                                                                         |
| ------ | ---------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| POST   | `/api/payments/create-order` | Internal (called by contribution flow; retry path) | New order for an existing pending contribution                                                  |
| POST   | `/api/payments/verify`       | Public                                             | Verify checkout signature `{ orderId, paymentId, signature }`                                   |
| POST   | `/api/webhooks/razorpay`     | Provider (HMAC)                                    | Raw-body signature verification → idempotent event processing. Always 2xx after durable receipt |

## 6. Gift reservations — Phase 6

| Method | Path                                         | Auth                 | Purpose                                                                                                      |
| ------ | -------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------ |
| POST   | `/api/reservations`                          | Public, rate-limited | `{ wishlistItemId, guestName, guestEmail }` → `{ reservationUrl }` (raw token only in this response + email) |
| GET    | `/api/reservations/[token]`                  | Token holder         | Reservation + gift details                                                                                   |
| POST   | `/api/reservations/[token]/confirm-purchase` | Token holder         | Mark purchased (guest-confirmed, unverified)                                                                 |
| POST   | `/api/reservations/[token]/cancel`           | Token holder         | Cancel; gift becomes available                                                                               |

## 7. Admin — Phase 7

| Method | Path                                       | Purpose                               |
| ------ | ------------------------------------------ | ------------------------------------- |
| GET    | `/api/admin/overview`                      | Platform counts (excluding test rows) |
| GET    | `/api/admin/payments?query=&status=&page=` | Search by provider order/payment id   |
| GET    | `/api/admin/weddings?query=&status=&page=` | Search weddings                       |
| GET    | `/api/admin/users?query=&page=`            | Search users                          |

All require `requireAdmin()`; every admin mutation writes `admin_actions`.
