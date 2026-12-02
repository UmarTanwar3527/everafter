# EverAfter — Security

> Status: **Phase 2.** Secrets, headers, config validation, authentication wiring, the Data Access Layer, RLS and
> storage policies are built and tested (RLS against PostgreSQL with a Supabase shim — not yet against a hosted project).
> Payment and reservation controls are designed here and arrive in Phases 5–6.

## 1. Principles

- **Deny by default.** RLS on every table; no `anon` access to contributions, payments, reservations or raw webhooks.
- **Defence in depth.** `proxy.ts` (optimistic) → Data Access Layer (authoritative) → Postgres RLS (last line).
- **Least privilege.** The browser uses the publishable key with the user's session. The secret key is used only in
  `server-only` modules and only for operations that cannot be expressed with RLS (webhooks, admin, guarded RPCs).
- **Never trust the client** for roles, amounts, prices, item state or payment outcome.
- **Minimise personal data.** Guest emails are never public, never sent to analytics, and only shown to couples when needed.

## 2. Secrets and configuration — _Built_

| Control                  | Implementation                                                                                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No secrets in the repo   | `.env*` git-ignored; `.env.example` documents names only                                                                                                                                                                                    |
| Client/server separation | Only `NEXT_PUBLIC_*` vars are referenced in client code; server config lives in `src/config/env.ts` guarded by `import "server-only"`                                                                                                       |
| Startup validation       | `src/instrumentation.ts` validates env on boot; invalid combinations (payments enabled without secrets, live keys without approval, test adapter with payments enabled, partial Supabase/email config) stop the server with a clear message |
| Payments off by default  | `PAYMENTS_ENABLED=false` unless explicitly enabled                                                                                                                                                                                          |

## 3. HTTP hardening — _Built_

Set in `next.config.ts` for every route: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
`X-Frame-Options: DENY`, `Permissions-Policy` (camera, microphone, geolocation disabled), `Strict-Transport-Security`
(production). `poweredByHeader: false`.

A strict Content-Security-Policy (nonce-based) is planned for Phase 8 once Razorpay Checkout, PostHog and Sentry origins
are known — adding it earlier would need repeated loosening.

## 4. Authentication — _Built (Phase 2); activates when Supabase is configured_

| Control                | Implementation                                                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Provider               | Supabase Auth (email + password). Google OAuth: callback route exists (`/auth/callback`); enabling it is a Phase 3 configuration step                                                                        |
| Password policy        | App: 8–72 chars with a letter and a digit (Zod, client + server). Supabase: `minimum_password_length = 8`, `password_requirements = letters_digits`; enable leaked-password protection on the hosted project |
| Email verification     | `enable_confirmations = true`; links complete at `/auth/confirm` (token-hash or PKCE code)                                                                                                                   |
| Sessions               | HTTP-only cookies managed by `@supabase/ssr`; refreshed in `src/proxy.ts` with `getClaims()`; no-cache headers applied whenever auth cookies are set                                                         |
| Enumeration resistance | Registering an existing email, resetting an unknown email and resending verification all return the same success response; bad credentials get one generic message                                           |
| Error hygiene          | `mapAuthError()` returns fixed user-facing messages and logs only the provider error code — never emails, passwords or raw provider messages                                                                 |
| Open redirects         | `?next=` values pass through `safeRedirectPath()` (rejects absolute, protocol-relative, backslash and control-character tricks); recovery links always land on `/reset-password`                             |
| Rate limits            | Supabase Auth built-in limits (sign-in/sign-up, email sends); app-level `check_rate_limit()` available for public endpoints                                                                                  |
| Without Supabase       | Auth actions report "Accounts aren't open yet"; protected routes redirect to `/login` (closed, never open)                                                                                                   |

## 5. Authorisation — _Built (Phase 2)_

| Layer                | What it does                                                                                                                                                                                        | Where                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| 1. `proxy.ts`        | Optimistic: signed-out visitors to `/dashboard/*` or `/admin/*` are redirected to `/login?next=…`                                                                                                   | `src/proxy.ts`                               |
| 2. Data Access Layer | Authoritative: `getCurrentUser()` (verified with the Auth server), `requireUser()`, `requireAdmin()` (non-admins get 404). Every protected page, Server Action and Route Handler calls one of these | `src/features/auth/session.ts`               |
| 3. Postgres RLS      | Final word on data access, even if layers 1–2 have a bug                                                                                                                                            | `supabase/migrations/20261202120600_rls.sql` |

| Actor         | How identified                                                      | Can                                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guest         | No account                                                          | Read published public weddings via `get_public_wedding` / `get_public_wishlist`; (Phases 4–6) create pending contributions and reservations through rate-limited server actions; act on own reservation with the raw token |
| Couple member | Session + `wedding_members` row + active profile                    | Manage own wedding, items, privacy; read own contributions/reservations. Editors cannot publish or change the slug                                                                                                         |
| Admin         | Session + `admin_users` row + active profile (`private.is_admin()`) | Platform-wide read; review reports; every decision logged in `admin_actions`                                                                                                                                               |

The secret (service-role) key is only used via `createSupabaseAdminClient()` in `server-only` code, never shipped to the browser.

## 6. Row Level Security — _Built (Phase 2)_

Full table-by-table matrix: [`DATABASE_SCHEMA.md` §6](./DATABASE_SCHEMA.md#6-row-level-security-and-privileges).

**Design decisions and why**

| Decision                                                                                                      | Reason                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Revoke all table privileges from `anon`/`authenticated`, then grant explicitly                                | Does not depend on platform default grants; a new table is inaccessible until deliberately exposed                                                 |
| Column-level `UPDATE`/`INSERT` grants on `profiles`, `weddings`, `wishlist_items`, `notifications`, `reports` | Users cannot set their own `status`, suspension, ownership, publication timestamp, currency, or move items between weddings — even via the raw API |
| `reservation_token_hash` not granted to `authenticated`                                                       | Couples see who reserved, never the token material                                                                                                 |
| Guests read only through security-definer functions                                                           | Exposes exactly the public-safe columns and applies privacy settings server-side                                                                   |
| Helper functions in `private` schema                                                                          | Policies can use them; the Data API cannot call them                                                                                               |
| `is_wedding_member` and `is_admin` require an active profile                                                  | Suspension takes effect immediately for data access                                                                                                |
| Triggers for immutability/append-only/no-delete                                                               | Apply to every role, including `service_role`                                                                                                      |
| `weddings_select` also matches `owner_id = auth.uid()`                                                        | Lets `INSERT … RETURNING` work before the owner-membership trigger row is visible                                                                  |

**Proof:** `tests/db/rls.test.ts` and `tests/db/public-api.test.ts` (53 tests) attempt cross-couple reads/writes, privilege
escalation (self-granting admin, editing status/suspension, moving items), anonymous table access, token-hash reads, deletes of
financial rows and audit-log tampering. A deliberate policy break (contributions readable by everyone) was confirmed to fail the suite.

**Storage:** `wedding-media` writes and listings are restricted to `weddings/<wedding_id>/` for that wedding's members and
`users/<user_id>/` for that user (`private.can_manage_media`).

## 7. Guest-facing flows — _Planned_

| Threat                    | Control                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------- |
| Amount tampering          | Server recomputes everything from DB rows; client amount is only a request, validated against limits      |
| Overfunding race          | `create_pending_contribution()` locks the item row; counts paid + live pending                            |
| Fake "success" redirect   | Success page reads status from DB; only verified signature + webhook mark `paid`                          |
| Duplicate webhooks        | `payment_events.provider_event_id` unique; transitions are idempotent                                     |
| Reservation hijack        | 256-bit random token, only SHA-256 hash stored, constant-time compare, token never in public data or logs |
| Double reservation        | Partial unique index on active reservations                                                               |
| Spam / abuse              | Per-IP + per-item rate limits on contributions, reservations and reports; honeypot field on public forms  |
| XSS via couple/guest text | React escaping; no `dangerouslySetInnerHTML` for user content; length limits                              |
| Malicious uploads         | MIME + magic-byte check, size cap, random keys, images re-encoded by `next/image` on delivery             |
| Open redirects            | Post-login `next` parameter must be a relative path on an allow-list                                      |

## 8. Payments and PCI — _Planned_

Card/UPI data is entered only in Razorpay Checkout; EverAfter never sees or stores it, which keeps PCI DSS scope minimal
(merchant obligations still apply and must be confirmed with Razorpay). Webhook signatures are verified with HMAC-SHA256 over
the raw body using `RAZORPAY_WEBHOOK_SECRET`, compared in constant time. See [`PAYMENT_FLOW.md`](./PAYMENT_FLOW.md).

## 9. Privacy and regulatory considerations

These need review by qualified legal/compliance advisers before launch — the notes below are engineering flags, not legal advice.

- **India — Digital Personal Data Protection Act, 2023 (DPDP)** and its rules: notice and consent for guest data,
  purpose limitation, retention limits, data-principal rights (access, correction, erasure — balanced against financial record retention).
- **RBI payment aggregator / marketplace rules:** collecting money on behalf of couples is a regulated activity; the settlement
  model (e.g. Razorpay Route linked accounts) must be approved before live payments.
- **Tax:** GST on any platform fees and the tax treatment of gifts need confirmation from a tax adviser.
- **GDPR** may apply to guests in the EU (NRI families) — cookie consent and analytics must respect it.
- **Analytics:** PostHog events carry no emails, names, messages or payment identifiers.
- **Retention:** financial records retained as required by law; guest messages and emails deletable on request where law allows.

## 10. Security testing checklist (Phase 8)

- [x] Cross-user and cross-wedding access attempts at the database level (direct queries as each role) — `tests/db`
- [ ] Cross-user attempts through UI, Server Actions and Route Handlers (Phase 3+ as those surfaces ship)
- [x] RLS tests for every table and role (anon, authenticated, member, editor, admin, service role) — on PostgreSQL + shim
- [ ] Re-run the RLS suite against a hosted Supabase project (blocked: no project yet)
- [ ] Admin routes with a non-admin session
- [ ] Secret exposure: build output and client bundles scanned for `SUPABASE_SECRET_KEY`, `RAZORPAY_KEY_SECRET`, webhook secret
- [x] Rate-limit function behaviour (`check_rate_limit`) — `tests/db`
- [ ] Rate limits wired into public endpoints (Phases 4–6)
- [ ] Webhook signature tampering and replay
- [ ] Reservation token brute-force resistance and expiry
- [x] Dependency audit (`npm audit`: 0 vulnerabilities, 2 December 2026) — repeat before release
