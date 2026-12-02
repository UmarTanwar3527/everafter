# EverAfter — API Documentation

> **Status: Design.** No Route Handlers exist yet. The only implemented server operations are the auth Server Actions
> (§1a), whose backing service is connected in Phase 2–3. Each entry is marked with its target phase and will be
> updated with final request/response examples when implemented.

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

## 1a. Authentication Server Actions — built (Phase 1), service pending (Phase 2–3)

Defined in `src/features/auth/actions.ts`. Each re-validates its input with the shared Zod schema in
`src/features/auth/schemas.ts`, then calls the `AuthService` boundary (`src/features/auth/service.ts`).

| Action                 | Input                                            | Current result                                                                           | After Phase 3                                                                                           |
| ---------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `registerAction`       | `{ fullName, email, password, confirmPassword }` | `VALIDATION_ERROR` with `fields`, or `SERVICE_UNAVAILABLE` ("Accounts aren't open yet…") | Supabase `signUp`; success → "check your inbox" (same response whether or not the email already exists) |
| `loginAction`          | `{ email, password }`                            | as above                                                                                 | Supabase password sign-in; generic error on bad credentials; redirect to `/dashboard`                   |
| `forgotPasswordAction` | `{ email }`                                      | as above                                                                                 | Supabase reset email; always the same success message                                                   |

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
