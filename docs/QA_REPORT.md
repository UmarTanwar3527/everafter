# EverAfter — QA Report (release candidate, 3 December 2026)

Scope: Phases 0–8 in the local environment. **No hosted services were available** (Supabase, Razorpay, Resend), so
full browser journeys through real Auth, payments and email are part of the launch checklist in
[`MANUAL_SETUP.md`](../MANUAL_SETUP.md) §11.

## Results

| Check                                                                                                                                                                    | Result                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint` · `npm run typecheck`                                                                                                                                     | ✅ clean (strict TS, typed routes, React Compiler rules)                                                                                                                                |
| `npm test` (Vitest: unit + component)                                                                                                                                    | ✅ **378 tests**, 30 files (re-run 5 December 2026)                                                                                                                                     |
| `npm run test:db` (PostgreSQL 16 + Supabase shim, all 17 migrations + seed)                                                                                              | ✅ **150 tests**, 7 files (re-run 5 December 2026)                                                                                                                                      |
| Mutation checks                                                                                                                                                          | ✅ disabling the overfunding guard or the reservation row lock fails 4 tests; files restored byte-identical                                                                             |
| `npm run build`                                                                                                                                                          | ✅ guest pages are Partial Prerender (static shell + streamed data); API routes dynamic                                                                                                 |
| `npm run test:e2e` (Playwright, desktop + Pixel 7, production build)                                                                                                     | ✅ **177 passed**, 1 skipped by design (5 December 2026; an earlier run that day had 5 intermittent axe failures on unchanged marketing pages, which passed on re-run)                  |
| Visual + axe (temporary fixture harness, deleted) — wedding page, dream page, contribution flow (all steps), receipts, reservation, admin components @1440 px and 360 px | ✅ 0 horizontal overflow, 0 console errors, 0 WCAG 2.1 A/AA violations (2 issues found and fixed: focusable scroll region for wide tables; CSP directive that broke plain-HTTP servers) |
| Secret exposure                                                                                                                                                          | ✅ build with sentinel values for every server secret: 0 occurrences in `.next/static`                                                                                                  |
| `npm audit` (production dependencies)                                                                                                                                    | ✅ 0 vulnerabilities                                                                                                                                                                    |

## Brief §22 scenario coverage

| Area                                                                                                                                                            | Covered by                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication, wedding, wishlist (Phases 2–3)                                                                                                                  | existing unit, DB and E2E suites (unchanged, all passing)                                                                                                              |
| Contributions: valid / below minimum / above maximum / anonymous / message visibility / pending / failed / verified / duplicate webhook / refunds / overfunding | `tests/db/guest-payments.test.ts`, `tests/unit/features/payment-service.test.ts`, `tests/unit/lib/payments.test.ts`, `tests/unit/components/guest-components.test.tsx` |
| Physical gifts: reservation / simultaneous attempts (two real connections) / expiry / cancellation / purchase / invalid token                                   | `tests/db/reservations.test.ts`, `tests/unit/features/reservations-service.test.ts`                                                                                    |
| Security: cross-user access, RLS, invalid admin access, secret exposure, rate limits, webhook tampering and replay, token brute force (256-bit, hashed)         | `tests/db/*`, `tests/e2e/guest-admin.spec.ts`, secret scan above                                                                                                       |
| Admin: roles, overview excluding test money, searches with literal wildcards, audited suspensions/reviews/categories, email de-duplication                      | `tests/db/admin.test.ts`                                                                                                                                               |
| Notifications: escaping, de-duplication, skipped when unconfigured, failures never throw                                                                        | `tests/unit/features/notifications.test.ts`                                                                                                                            |
| Performance: no client SDKs on guest pages, cached public pages, Razorpay script loaded only at payment, Sentry browser SDK only with a DSN                     | build output, code review                                                                                                                                              |

## Additions on 5 December 2026

Partner/editor invitations and the wedding switcher, contributions pagination, partial-email admin search and status-email
retries — see [`DEVELOPMENT_PROGRESS.md`](./DEVELOPMENT_PROGRESS.md). Covered by `tests/db/invitations.test.ts` (with a
mutation check: removing the invited-email or owner-only check fails tests), `tests/unit/features/members-service.test.ts`,
`tests/unit/components/invite-form.test.tsx`, `tests/unit/features/notifications.test.ts`, and E2E checks for the new routes
(redirects, invite page `noindex`/no-referrer, axe). Signed-in People page and switcher were not checked visually.

## Not verified (needs hosted services)

Real sign-up/sign-in; uploads through Supabase Storage; guest pages with live data; Razorpay Checkout, webhooks and refunds
in test mode; CSP compatibility with Razorpay's scripts; Resend delivery and rendering in mail clients; Vercel Cron.
