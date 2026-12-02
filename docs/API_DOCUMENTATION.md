# EverAfter — API Documentation

> **Status:** Authentication (§1a–1b) and the database read API (§1c) are implemented (Phase 2). Everything from §2 onwards is
> design, marked with its target phase, and will be updated with final request/response examples when implemented.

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

## 1b. Authentication routes — built (Phase 2)

| Method | Path                                               | Purpose                                                                                                               |
| ------ | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| GET    | `/auth/confirm?token_hash=…&type=…&next=…`         | Completes email confirmation, recovery and email change (`verifyOtp`). Recovery always continues to `/reset-password` |
| GET    | `/auth/confirm?code=…` and `/auth/callback?code=…` | Completes PKCE links and OAuth (`exchangeCodeForSession`)                                                             |

Both redirect to the sanitised `next` path on success, or to `/login?error=link_invalid` (bad/expired link) or
`/login?error=auth_unavailable` (Supabase not configured).

## 1c. Database read API (Supabase RPC) — built (Phase 2)

Called with `supabase.rpc(name, args)`; definitions in `supabase/migrations/20261202120700_public_api.sql` and `…0100_weddings.sql`.

| Function                                                 | Caller               | Returns                                                                                                                                                          |
| -------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_public_wedding({ p_slug })`                         | anon / authenticated | 0–1 rows of public-safe wedding fields (`wedding_date`, `venue`, `city` null unless shown)                                                                       |
| `get_public_wishlist({ p_wedding_id })`                  | anon / authenticated | Public items with `raised_amount` (null when amounts are private), `funded_percent`, `contributor_count` (null when names are private), `availability` for gifts |
| `is_slug_available({ p_slug })`                          | authenticated        | `boolean`                                                                                                                                                        |
| `check_rate_limit({ p_key, p_limit, p_window_seconds })` | service role only    | `boolean` (true = allowed)                                                                                                                                       |

## 2. Weddings — Phase 3/4

| Method | Path                         | Transport                           | Auth                          | Purpose                                                     |
| ------ | ---------------------------- | ----------------------------------- | ----------------------------- | ----------------------------------------------------------- |
| GET    | `/api/weddings/[slug]`       | Route Handler                       | Public                        | Public-safe wedding + wishlist (same data as `/w/[slug]`)   |
| POST   | `/api/weddings`              | Server Action `createWedding`       | User                          | Create draft wedding (owner membership in same transaction) |
| PATCH  | `/api/weddings/[id]`         | Server Action `updateWedding`       | Member (owner/partner/editor) | Update details, images, privacy                             |
| POST   | `/api/weddings/[id]/publish` | Server Action `setWeddingPublished` | Owner/partner                 | Publish/unpublish; requires verified email, slug, ≥ 1 item  |

`createWedding` request:

```json
{
  "partnerOneName": "Rahul",
  "partnerTwoName": "Priya",
  "weddingDate": "2027-02-20",
  "city": "Jaipur",
  "venue": "…",
  "story": "…",
  "slug": "rahul-priya"
}
```

## 3. Wishlist — Phase 3

| Method | Path                 | Transport                          | Auth                | Purpose                                                                |
| ------ | -------------------- | ---------------------------------- | ------------------- | ---------------------------------------------------------------------- |
| POST   | `/api/wishlist`      | Server Action `createWishlistItem` | Member              | Cash dream or physical gift (discriminated union on `itemType`)        |
| PATCH  | `/api/wishlist/[id]` | Server Action `updateWishlistItem` | Member              | Edit, activate/deactivate, mark completed, reorder                     |
| DELETE | `/api/wishlist/[id]` | Server Action `removeWishlistItem` | Member              | Deletes only when no financial/reservation history, otherwise archives |
| GET    | `/api/wishlist/[id]` | Route Handler                      | Public (if visible) | Public-safe item + funding summary                                     |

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
