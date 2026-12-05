# EverAfter — Security

> **Update (3 December 2026):** Phases 4–8 are built and tested locally — see `DEVELOPMENT_PROGRESS.md`, `QA_REPORT.md` and, for launch steps, `../MANUAL_SETUP.md`. Sections below marked "Planned" for Phases 4–8 are now implemented as described there.

> Status: **Phase 3.** Secrets, headers, config validation, authentication, the Data Access Layer, RLS, storage policies and
> the couple's dashboard controls (§7) are built and tested (RLS against PostgreSQL with a Supabase shim — not yet against a
> hosted project). Guest, payment and reservation controls are designed here and arrive in Phases 4–6.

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
| Provider               | Supabase Auth (email + password). Google OAuth built (`googleSignInAction` → PKCE → `/auth/callback`) and shown only when `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`                                             |
| Password policy        | App: 8–72 chars with a letter and a digit (Zod, client + server). Supabase: `minimum_password_length = 8`, `password_requirements = letters_digits`; enable leaked-password protection on the hosted project |
| Email verification     | `enable_confirmations = true`; links complete at `/auth/confirm` (token-hash or PKCE code)                                                                                                                   |
| Sessions               | HTTP-only cookies managed by `@supabase/ssr`; refreshed in `src/proxy.ts` with `getClaims()`; no-cache headers applied whenever auth cookies are set                                                         |
| Enumeration resistance | Registering an existing email, resetting an unknown email and resending verification all return the same success response; bad credentials get one generic message                                           |
| Error hygiene          | `mapAuthError()` returns fixed user-facing messages and logs only the provider error code — never emails, passwords or raw provider messages                                                                 |
| Open redirects         | `?next=` values pass through `safeRedirectPath()` (rejects absolute, protocol-relative, backslash and control-character tricks); recovery links always land on `/reset-password`                             |
| Rate limits            | Supabase Auth built-in limits (sign-in/sign-up, email sends); app-level `check_rate_limit()` available for public endpoints                                                                                  |
| Without Supabase       | Auth actions report "Accounts aren't open yet"; protected routes redirect to `/login` (closed, never open)                                                                                                   |

## 5. Authorisation — _Built (Phase 2)_

| Layer                | What it does                                                                                                                                                                                                                                                                                                                                    | Where                                                             |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 1. `proxy.ts`        | Optimistic: signed-out visitors to `/dashboard/*`, `/onboarding/*` or `/admin/*` are redirected to `/login?next=…`; signed-in visitors to a bare `/login`/`/register` go to `/dashboard` (never when `?next`/`?error` is present, which prevents redirect loops for suspended or rejected sessions)                                             | `src/proxy.ts`                                                    |
| 2. Data Access Layer | Authoritative: `getCurrentUser()` (verified with the Auth server), `requireUser()` (suspended → explicit message), `requireAdmin()` (non-admins get 404), `requireWedding()`, `requireOnboardingStep()`, and `authoriseUser()`/`authoriseWedding()` for Server Actions. The wedding is always derived from the session, never from client input | `src/features/auth/session.ts`, `src/features/weddings/access.ts` |
| 3. Postgres RLS      | Final word on data access, even if layers 1–2 have a bug                                                                                                                                                                                                                                                                                        | `supabase/migrations/20261202120600_rls.sql`                      |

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

## 7. Couple dashboard — _Built (Phase 3)_

| Threat                                     | Control                                                                                                                                                                                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Acting on another couple's wedding (IDOR)  | Actions never accept a wedding id; item ids are always combined with the caller's wedding id; RLS returns nothing for other weddings, which surfaces as "not found" (no existence leak)                                                                                                          |
| Forged input                               | Every Server Action re-parses with the same Zod schema as the form; amounts are recomputed in paise on the server; suggested amounts checked against the wedding's limits                                                                                                                        |
| Editors publishing or changing the address | Service check + the existing `weddings_guard_publishing` trigger                                                                                                                                                                                                                                 |
| Publishing empty or suspended pages        | Server-side preconditions (confirmed email, not suspended, ≥ 1 active visible item)                                                                                                                                                                                                              |
| Deleting financial history                 | Items with contributions/reservations can only be archived (UI hides Delete; the database trigger makes it safe under races; the service falls back to archiving)                                                                                                                                |
| Malicious uploads                          | File signature check (JPEG/PNG/WebP/AVIF; SVG/HTML/GIF rejected whatever the declared type), 4 MiB cap, random object names, content type set from the detected format, bucket MIME allow-list                                                                                                   |
| Attaching someone else's files             | A submitted image path is accepted only if unchanged, cleared, or inside the caller's own `weddings/<id>/` or `users/<id>/` folder; clean-up only ever deletes from those folders                                                                                                                |
| Location leaks in photos                   | Photos are re-encoded in the browser before upload, which drops EXIF metadata such as GPS coordinates                                                                                                                                                                                            |
| Tracking pixels on public pages            | Only our storage bucket and bundled `/images/…` are rendered; arbitrary external image URLs are ignored; `next/image` remote patterns allow only the `wedding-media` bucket                                                                                                                      |
| Preview showing more than guests see       | The preview uses the same database functions as the public page                                                                                                                                                                                                                                  |
| Abuse of uploads / slug checks             | `check_rate_limit` via the secret key: 40 uploads/hour, 60 slug checks/minute per user (fail-open when unconfigured — logged)                                                                                                                                                                    |
| Error leakage                              | `dbFailure()` maps database errors to fixed messages and logs only the error code                                                                                                                                                                                                                |
| Joining a wedding uninvited                | Only the owner can invite (`create_wedding_invitation` checks the role in the database). A link works only for the invited email, expires after 7 days and can be cancelled; the token is 256-bit, derived with `APP_SECRET`, and only its SHA-256 is stored (column never granted to API roles) |
| A forwarded invitation link                | `accept_wedding_invitation` compares the signed-in account's email with the invitation; any other account gets `wrong_account`. The invite page sends `<meta name="referrer" content="no-referrer">` and `noindex`                                                                               |
| Tampering with the wedding switcher        | The `everafter_wedding` cookie is a preference only: the dashboard chooses among the caller's own memberships, so another wedding's id is ignored                                                                                                                                                |
| Invitation spam                            | 20 invitations/hour per user, at most 10 people (members + open invitations) per wedding                                                                                                                                                                                                         |

**Anonymous contributions (decision to confirm with product):** "anonymous" hides the guest's name from other guests; the couple
still sees it in the dashboard, labelled "Anonymous to other guests". Guest-facing copy in Phase 4 must say so.

## 8. Guest-facing flows — _Planned_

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
| Open redirects            | Post-login `next` parameter must be a relative path on an allow-list                                      |

## 9. Payments and PCI — _Planned_

Card/UPI data is entered only in Razorpay Checkout; EverAfter never sees or stores it, which keeps PCI DSS scope minimal
(merchant obligations still apply and must be confirmed with Razorpay). Webhook signatures are verified with HMAC-SHA256 over
the raw body using `RAZORPAY_WEBHOOK_SECRET`, compared in constant time. See [`PAYMENT_FLOW.md`](./PAYMENT_FLOW.md).

## 10. Privacy and regulatory considerations

These need review by qualified legal/compliance advisers before launch — the notes below are engineering flags, not legal advice.

- **India — Digital Personal Data Protection Act, 2023 (DPDP)** and its rules: notice and consent for guest data,
  purpose limitation, retention limits, data-principal rights (access, correction, erasure — balanced against financial record retention).
- **RBI payment aggregator / marketplace rules:** collecting money on behalf of couples is a regulated activity; the settlement
  model (e.g. Razorpay Route linked accounts) must be approved before live payments.
- **Tax:** GST on any platform fees and the tax treatment of gifts need confirmation from a tax adviser.
- **GDPR** may apply to guests in the EU (NRI families) — cookie consent and analytics must respect it.
- **Analytics:** PostHog events carry no emails, names, messages or payment identifiers.
- **Retention:** financial records retained as required by law; guest messages and emails deletable on request where law allows.

## 11. Security testing checklist (Phase 8)

- [x] Cross-user and cross-wedding access attempts at the database level (direct queries as each role) — `tests/db`
- [x] Cross-wedding attempts through Server Actions: wedding derived from the session, item ids scoped to it, malformed ids and
      invalid input rejected before any lookup — unit tests with a recording client (`tests/unit/features/*`)
- [ ] Cross-user attempts through the UI on a hosted project (blocked: no project yet)
- [x] Upload validation (disguised files, foreign folders, external URLs) — `tests/unit/features/media-service.test.ts`
- [x] RLS tests for every table and role (anon, authenticated, member, editor, admin, service role) — on PostgreSQL + shim
- [ ] Re-run the RLS suite against a hosted Supabase project (blocked: no project yet)
- [ ] Admin routes with a non-admin session
- [ ] Secret exposure: build output and client bundles scanned for `SUPABASE_SECRET_KEY`, `RAZORPAY_KEY_SECRET`, webhook secret
- [x] Rate-limit function behaviour (`check_rate_limit`) — `tests/db`
- [ ] Rate limits wired into public endpoints (Phases 4–6)
- [ ] Webhook signature tampering and replay
- [ ] Reservation token brute-force resistance and expiry
- [x] Dependency audit (`npm audit`: 0 vulnerabilities, 2 December 2026) — repeat before release
