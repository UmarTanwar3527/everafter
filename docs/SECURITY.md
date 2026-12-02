# EverAfter — Security

> Status: **Phase 1.** Secret handling, headers and config validation are built. Auth, RLS and payment
> controls are designed here and will be implemented (and this document updated with the final policy SQL)
> in Phases 2–7.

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

## 4. Authentication — _Planned (Phase 2–3)_

- Supabase Auth, email + password (min 8 chars, checked against Supabase's leaked-password protection when enabled), optional Google OAuth.
- Email verification required before publishing a wedding.
- Session cookies: HTTP-only, `Secure`, `SameSite=Lax`, refreshed in `proxy.ts`.
- Auth errors are generic ("email or password is incorrect") to avoid account enumeration; duplicate-email registration
  responds the same way as success and sends an email instead.
- Rate limits on login, register, password reset (Supabase built-ins + app-level limiter).

## 5. Authorisation — _Planned_

| Actor         | How identified                                                               | Can                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guest         | No account                                                                   | Read published public weddings via RPC; create pending contributions and reservations through rate-limited server actions; act on own reservation with the raw token |
| Couple member | Supabase session + `wedding_members` row                                     | Manage own wedding, items, privacy; read own contributions/reservations                                                                                              |
| Admin         | Supabase session + `admin_users` row (checked server-side with `is_admin()`) | Platform views, suspend users/weddings, reconcile payments, resolve reports — every action logged in `admin_actions`                                                 |

Admin access is never inferred from client state or a hidden menu. `/admin` layouts call `requireAdmin()` and RLS repeats the check.

## 6. Row Level Security — _Planned_

Summary table in [`DATABASE_SCHEMA.md` §5](./DATABASE_SCHEMA.md#5-row-level-security-summary). Phase 2 will add here, for each table:
the exact policy SQL, the reason, and the test that proves it (including cross-tenant read/write attempts).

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

- [ ] Cross-user and cross-wedding access attempts (UI, Server Actions, Route Handlers, direct Supabase queries)
- [ ] RLS tests for every table and role (anon, authenticated, member, admin)
- [ ] Admin routes with a non-admin session
- [ ] Secret exposure: build output and client bundles scanned for `SUPABASE_SECRET_KEY`, `RAZORPAY_KEY_SECRET`, webhook secret
- [ ] Rate-limit behaviour on public endpoints
- [ ] Webhook signature tampering and replay
- [ ] Reservation token brute-force resistance and expiry
- [ ] Dependency audit (`npm audit`)
