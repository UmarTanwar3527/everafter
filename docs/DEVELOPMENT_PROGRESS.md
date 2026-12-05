# EverAfter — Development Progress

_Last updated: 5 December 2026_

| Phase                           | Status                                                                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 0 — Inspection and planning     | ✅ Complete                                                                                               |
| 1 — Brand and design system     | ✅ Complete                                                                                               |
| 2 — Backend foundation          | ✅ Built and tested locally — **hosted Supabase verification pending**                                    |
| 3 — Couple experience           | ✅ Built and tested locally — **hosted end-to-end run pending**                                           |
| 4 — Guest experience            | ✅ Built and tested locally — **hosted end-to-end run pending**                                           |
| 5 — Payments                    | ✅ Built and tested locally (simulator + Razorpay adapter) — **Razorpay test-mode run pending; live off** |
| 6 — Physical gifts              | ✅ Built and tested locally (incl. real concurrency test) — **hosted run pending**                        |
| 7 — Admin and notifications     | ✅ Built and tested locally — **Resend delivery and admin UI on hosted project pending**                  |
| 8 — QA and production readiness | ✅ Release candidate locally — manual launch steps in [`MANUAL_SETUP.md`](../MANUAL_SETUP.md)             |

Since the release candidate: guest convenience fee, instant sign-up and two form fixes (3 December) — see
[Post-release-candidate changes](#post-release-candidate-changes-3-december-2026).

---

## Phase 0 — Inspection and planning ✅

**Found:** a fresh `create-next-app` scaffold (Next.js 16.4.6, React 19.3, Tailwind 4.3, shadcn `radix-nova` with 11 primitives,
Zod 4, `motion`, lucide) with Cache Components and Partial Prefetching enabled. Default page untouched; no git repository.
Environment: Node 24.16, npm 11.13, Chrome + Playwright Chromium available; **no Docker or Supabase CLI**; Homebrew Postgres 16 client present.

**Delivered**

- Documentation set in `docs/` (plan, architecture, schema design, security, payment flow, API, deployment, conventions).
- `.env.example` (current Supabase key names, legacy fallbacks) and validated config: `src/config/env.ts` + `src/instrumentation.ts`.
- Tooling: Prettier (+ Tailwind sorting), Vitest + React Testing Library (jsdom), Playwright (installed Chrome), axe-core,
  scripts `typecheck`, `test`, `test:e2e`, `format`, `check`.
- `next.config.ts`: `typedRoutes`, security headers, explicit image formats/qualities, `poweredByHeader: false`.
- Money utilities (`src/lib/money.ts`) — integer paise, Indian formatting, funding maths.

**Verified**

- Unit tests for env validation and money (20 at the time). Production build passed.
- `next start` with a valid env logs the integration summary; with `PAYMENTS_ENABLED=true` + live key and no secrets the
  server refuses to serve (HTTP 500) with a clear list of problems.
- Security headers present on responses.

## Phase 1 — Brand and design system ✅

**Delivered**

- Design tokens (brand palette + contrast-safe functional shades), typography (Playfair Display, Inter, Cormorant Garamond),
  radius/elevation/motion tokens, zero-JS scroll reveal — see `DESIGN_SYSTEM.md`.
- Component library: Button (8 variants), Input, Textarea, Label, FormField, Alert, Card, Badge (incl. `sample`/`test`),
  Dialog, Sheet, Accordion, Progress, Separator, Wordmark, Container, Section/SectionHeader, StatusMessage.
- Layout: sticky header with responsive sheet menu (`aria-current`, closes on navigation), config-driven footer, skip link.
- Wishlist presentation: `FundingProgress` (server-rendered, privacy-aware), `DreamCard`, `GiftCard`.
- **Homepage** with all nine brief sections; sample wishlist (Rahul & Priya) clearly labelled as sample content.
- Marketing pages: How It Works, Inspiration, About, FAQ (with FAQPage JSON-LD), Contact, Privacy (draft), Terms (draft).
- Auth pages: Register, Login, Forgot password — React Hook Form + Zod, server-side re-validation, accessible errors.
  The auth service reports "Accounts aren't open yet" until Supabase is connected (Phase 2–3).
- Branded 404, error and global-error states; sitemap, robots, icon, Open Graph/Twitter image, per-page metadata, canonical URLs.
- 22 interim photographs (Unsplash License) with a central alt-text registry — see `ASSET_CREDITS.md`.

**Verified (2 December 2026)**

| Check                                              | Result                                                                                                  |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                     | ✅ no errors                                                                                            |
| `npm run typecheck`                                | ✅ — `typedRoutes` confirmed to reject links to non-existent routes                                     |
| `npm test` (Vitest)                                | ✅ 34 tests, 5 files (money, env, auth schemas, RegisterForm, FundingProgress)                          |
| `npm run build`                                    | ✅ all 16 routes prerendered as static                                                                  |
| `npm run test:e2e` (Playwright, desktop + Pixel 7) | ✅ 53 passed, 1 skipped by design (mobile-menu test on desktop)                                         |
| Accessibility (axe, WCAG 2.1 A/AA)                 | ✅ 0 violations on all 11 pages, desktop and mobile                                                     |
| Responsive                                         | ✅ no horizontal overflow at 360px and 1440px; manual screenshot review of homepage, auth and sub-pages |
| Links                                              | ✅ every internal link on marketing pages returns 200 (E2E)                                             |
| Console                                            | ✅ no errors or warnings on any page                                                                    |

## Phase 2 — Backend foundation ✅ (local) · hosted verification pending

**Approach.** No Supabase project or Docker was available, so the backend was built against a disposable PostgreSQL 16
cluster with a test-only Supabase compatibility shim (roles, `auth` and `storage` objects), and the Supabase CLI was
installed via npm. Everything activates automatically once Supabase credentials are added.

**Delivered**

- **Supabase project config** (`supabase/config.jsonc`, CLI 3.x format — replaces the brief's `config.toml`): email
  confirmation required, 8-character letters+digits passwords, secure password change, local redirect URLs.
- **9 migrations** (`supabase/migrations/`): 16 tables, all with RLS; explicit table- and column-level privileges; 33
  policies; triggers for `updated_at`, profile creation, owner membership, publish stamping, editor publishing guard,
  wedding_id derivation, item delete guard, immutable amounts, no-delete financial tables, append-only audit tables and
  automatic payment status history; public read API (`get_public_wedding`, `get_public_wishlist`), `is_slug_available`,
  `check_rate_limit`; `wedding-media` storage bucket and folder policies. See `DATABASE_SCHEMA.md`.
- **Seed data** (`supabase/seed.sql`, dev only): 4 demo logins, published and draft weddings, the brief's 5 wishlist items,
  simulated contributions in every status, payments, a refund, a webhook event, a reservation and notifications — all
  labelled "(Demo)" and flagged `is_test`.
- **Typed access:** `src/types/database.ts` generated by the Supabase CLI from the migrations (`npm run db:types`).
- **Supabase clients:** user-scoped server client, browser client, secret-key admin client (`server-only`), proxy session
  refresh (`getClaims()`, no-cache headers on auth cookies).
- **Authentication:** Supabase-backed register / sign-in / password reset / resend verification / update password / sign-out
  with enumeration-safe responses and sanitised error messages; `/auth/confirm` + `/auth/callback`; `/verify-email` and
  `/reset-password` pages; link-error banner on `/login`; open-redirect protection for `?next=`.
- **Authorisation:** `src/proxy.ts` optimistic protection of `/dashboard` and `/admin` (closed when auth is not configured);
  Data Access Layer `getCurrentUser`, `getCurrentProfile`, `requireUser`, `requireAdmin`.
- **Tooling:** `npm run db:start|db:stop|test:db|db:types`; database helpers refuse to drop non-local or non-`everafter_*`
  databases.

**Verified (2 December 2026)**

| Check                                                     | Result                                                                                                                                                                                                                              |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Migrations + seed apply to a fresh PostgreSQL 16 database | ✅ 16 tables, 16 with RLS, 33 policies                                                                                                                                                                                              |
| `npm run test:db`                                         | ✅ 53 tests (public API, privacy, funding rules, cross-user isolation, column privileges, editor limits, slugs, amounts, immutability, audit history, webhook idempotency, double reservations, admin access, storage, rate limits) |
| Mutation check                                            | ✅ deliberately opening the contributions policy made the suite fail; file restored byte-identical                                                                                                                                  |
| `npm test` (Vitest)                                       | ✅ 78 tests, 9 files (adds redirect safety, auth service mapping, login action, proxy)                                                                                                                                              |
| `npm run lint` / `npm run typecheck`                      | ✅ (Supabase queries type-checked against generated types)                                                                                                                                                                          |
| `npm run build`                                           | ✅ 22 routes; auth pages static, `/auth/*` dynamic, proxy registered                                                                                                                                                                |
| `npm run test:e2e`                                        | ✅ 65 passed, 1 skipped by design (incl. protected-route redirects, auth-link errors, axe on new pages)                                                                                                                             |
| `npm audit`                                               | ✅ 0 vulnerabilities                                                                                                                                                                                                                |

**Not yet verified (needs a hosted Supabase project)**

- Real sign-up / confirmation email / sign-in / reset flows end to end.
- Migrations on Supabase's Postgres 17 with its real `auth`/`storage` schemas (the shim mirrors only what we use).
- RLS through PostgREST, storage uploads through the Storage API, Supabase Security Advisor review.

## Phase 3 — Couple experience ✅ (local) · hosted verification pending

**Approach.** Still no Supabase project, network access or Docker in the build environment, so Phase 3 was built against the
same local PostgreSQL + shim used in Phase 2. Database behaviour is tested directly; application logic is tested with a
recording fake of the Supabase client; signed-in screens were checked visually through a temporary fixture harness (deleted
afterwards, never committed). A real sign-up → onboarding → publish run needs the hosted project.

**Delivered**

- **Database** (`supabase/migrations/20261202200000_couple_experience.sql`): one shared definition of verified funding and gift
  availability; the guest view of a wedding/wishlist (privacy applied) now shared by guests (`get_public_*`, same signatures) and
  the couple's preview (`get_wedding_preview`, `get_wishlist_preview`); member-only `get_dashboard_wishlist`, `get_wedding_stats`,
  `get_wedding_activity`; atomic, all-or-nothing `reorder_wishlist_items` (runs as the caller, so RLS applies);
  `first_available_slug`. Types regenerated.
- **7-step resumable onboarding** (`/onboarding/*`): account → couple (+ photo) → details → page design → first item → preview →
  choose address and publish. `weddings.onboarding_step` stores the furthest step; steps can be revisited, never skipped ahead.
- **Slugs:** generated from the names (`rahul-priya`), with year/number/random fallbacks resolved by the database in one call,
  retry on a concurrent duplicate, live availability check and editing (couple only).
- **Dashboard** (`/dashboard/*`, sidebar on desktop, sheet menu on mobile): overview with seven database-backed statistics,
  recent activity, wishlist overview, page preview card, copy-link and WhatsApp sharing; wedding page editing in three sections;
  full-page preview; wishlist CRUD with reorder, pause/activate, complete, archive/restore and delete (archive is forced when
  money or reservations exist); read-only contributions and gift-reservation records; privacy settings and contribution limits;
  account settings (name, password-reset email, page address, sign out).
- **Photo uploads:** browser resize to ≤ 2400 px (re-encoding strips EXIF/GPS), Server Action upload with signature check,
  4 MiB cap, random object names, ownership checks before a path is saved, best-effort removal of replaced photos.
- **Publish / unpublish** with server-side rules (couple only, confirmed email, not suspended, ≥ 1 active visible item) and a
  confirmation before unpublishing.
- **Public page `/w/[slug]` (foundation for Phase 4):** renders the published page from the guest API with sharing; drafts,
  private and suspended pages are indistinguishable from missing ones; `noindex` unless the couple opts in.
- **Auth completion:** post-sign-in and post-verification destination is now `/dashboard` (new couples are sent into
  onboarding); signed-in visitors to `/login`/`/register` go to their dashboard; suspended accounts get an explicit message;
  "Continue with Google" behind `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` (off).
- **UI components:** DropdownMenu, NativeSelect, ToggleField (switch), ImageUploadField, AmountChipsField, ConfirmDialog, dashboard
  shell/nav/stat cards/activity/empty states, WeddingPageView; Dream/Gift cards now handle missing photos and private amounts.

**Verified (2 December 2026, local environment)**

| Check                                   | Result                                                                                                                                                           |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:db`                       | ✅ 69 tests (53 existing + 16 new: preview = public view, member-only dashboard reads, statistics from verified rows only, activity, atomic reorder, slugs)      |
| Mutation check                          | ✅ counting `pending` as funded and removing the membership gate on statistics failed 7 tests (public + dashboard); file restored byte-identical                 |
| `npm test` (Vitest)                     | ✅ 230 tests, 22 files (adds slugs, onboarding, schemas, rupee parsing, media, services, actions, proxy redirects, forms, wedding page)                          |
| `npm run lint` / `npm run typecheck`    | ✅ clean (React Compiler-safe `useWatch` throughout)                                                                                                             |
| `npm run build`                         | ✅ 40 routes; dashboard and onboarding prerender a static shell and stream per-user content                                                                      |
| `npm run test:e2e`                      | ✅ 109 passed, 1 skipped by design (adds redirects for all 17 new protected routes, public not-found + `noindex`, Google hidden, suspended message, axe on `/w`) |
| Visual + axe check of signed-in screens | ✅ via temporary fixture harness at 1440 px and 360 px: no horizontal overflow, no console errors, 0 axe WCAG 2.1 AA violations (two issues found and fixed)     |

**Not yet verified (needs a hosted Supabase project)**

- Sign-up → confirm → onboarding → upload → publish → share against real Auth, PostgREST and Storage.
- Storage uploads and removals through the Storage API (policies are tested at the database level only).
- Google sign-in (needs an OAuth client).

## Phases 4–8 — Guest experience, payments, gifts, admin, QA ✅ (local) · hosted verification pending

**Approach.** Same constraints as Phases 2–3 (no Supabase project, no Razorpay/Resend keys). Every database rule is
tested on PostgreSQL with the Supabase shim, including a real two-connection race for gift reservations; application
logic is tested with a recording client fake and a stubbed provider; guest screens were checked visually and for
accessibility through a temporary fixture harness (deleted afterwards). Downloading a local PostgREST binary for a
full-stack browser run was blocked by the environment's safety policy, so full journeys move to the manual checklist.

**Phase 4 — Guest experience**

- `/w/[slug]` cached per wedding (`"use cache"`, `cacheLife("minutes")`, tags `wedding:<id>` / `wedding-slug:<slug>`),
  refreshed by every couple edit (`updateTag`) and every verified payment, refund, reservation or admin decision
  (`revalidateTag(…, { expire: 0 })`). Contribute / Reserve buttons per item; never a button that can't work
  ("Contributions open soon" when payments are off).
- `/w/[slug]/dream/[id]` dream/gift page: story, privacy-aware progress, blessings for that item, sharing.
- **Blessings wall** (`get_public_blessings`): names, messages and amounts only as each couple allows; anonymous guests
  never named or amounted; emails never returned. The couple's preview uses the same function.
- `/contribute/[itemId]`: amount (suggested chips within live limits + custom) → details (name, email, message with a
  counter and visibility explanation, anonymity toggle only if allowed) → review (couple, item, message, fees, total)
  → secure payment. Live limits from `get_contribution_limits` (remaining after verified + live pending money).
- Per-wedding Open Graph image (names, date, city; Playfair/Inter, no photos), JSON-LD `Event` for indexable pages,
  sitemap lists only opted-in weddings, `noindex` everywhere else. "Report this page" form (`/w/[slug]/report`).
- JSON API: `GET /api/weddings/[slug]`, `GET /api/wishlist/[id]`.

**Phase 5 — Payments** (`src/lib/payments/`, `supabase/migrations/20261203110000_payments.sql`)

- Provider interface; **Razorpay adapter over REST** (orders, payment fetch, order payments, refunds, checkout and webhook
  HMAC verification in constant time); **simulator** (`PAYMENT_PROVIDER=test`, refuses production) with `/checkout/simulate`.
- `create_pending_contribution` locks the item row: wedding/item visibility, limits, anonymity, and the **overfunding
  guard counting live pending checkouts**; app-chosen ids so receipt links can be derived.
- `record_payment_update` (authorized / captured / failed, idempotent, legal transitions only, late capture kept and
  flagged if it overfunds), `record_refund` (ledger; totals from processed refunds), `record_payment_event` (unique event
  ids), status history tagged with source and provider event id.
- Flow: server action → pending row + order → Razorpay Checkout → `verify` (signature **and** provider API fetch) →
  webhook confirms independently → effects (cache refresh, emails, analytics). Pending page polls and reconciles on demand;
  daily job reconciles stuck orders. Success/pending/failed pages read the database and redirect if the URL disagrees.
- Receipts: `?contribution=<id>&token=<HMAC(APP_SECRET, id)>`; only the token's SHA-256 is stored.
- JSON API: `POST /api/contributions`, `GET /api/contributions/[id]/status`, `POST /api/payments/create-order`,
  `POST /api/payments/verify`, `POST /api/webhooks/razorpay`.

**Phase 6 — Physical gifts** (`20261203120000_gift_reservations.sql`, `src/features/reservations/`)

- `create_gift_reservation` (row lock + existing partial unique index; lapsed holds freed first), token actions
  (mark purchased — allowed after a lapsed hold if nobody else holds it, cancel, extend +7 days up to 30), couple
  management (release / mark bought / extend) on `/dashboard/gifts`, expiry job, reminder emails 48 h before expiry.
- `/reserve/[itemId]`, `/reservation/[token]` (no-referrer; purchases labelled guest-confirmed, unverified).
- JSON API: `POST /api/reservations`, `GET /api/reservations/[token]`, `POST …/confirm-purchase`, `POST …/cancel`.

**Phase 7 — Admin and notifications** (`20261203130000_admin_notifications.sql`, `src/features/admin/`,
`src/features/notifications/`, `src/lib/email/`)

- Roles `admin` / `support` checked in the database by every admin function; non-admins get 404 pages / 401 JSON.
- `/admin` overview (money excludes test rows; needs-attention links), users (search, detail, suspend/restore),
  weddings (search, content review, members, money, reports, suspend/restore), payments (search by provider reference
  or email, detail with status history and refund ledger, **refund**, **reconcile with provider**, failed webhooks with
  **reprocess**, failed emails), contributions, gift reservations, reports (record decisions), categories, audit log.
  Every decision writes `admin_actions` in the same transaction.
- Resend over REST with branded HTML + text templates for every email in brief §18; Supabase Auth templates in
  `supabase/templates/`. Central service with a **delivery log de-duplicated per (template, key)** and idempotent
  in-app notifications, so duplicate webhooks never double-email; failures are logged and retried by the daily job and
  never affect payments. Couples get a Notifications page and an unread banner.
- Daily maintenance (`/api/cron/maintenance`, `vercel.json`): expire stale records, reconcile payments, reminders,
  failure emails, email retries, orphaned-upload clean-up (`find_orphaned_media`).

**Phase 8 — QA and production readiness**

- Content-Security-Policy (self + Supabase + `*.razorpay.com`; `frame-ancestors 'none'`, `object-src 'none'`), Sentry
  (`@sentry/nextjs`, errors only, all personal-data collection off, guest tokens scrubbed; browser SDK loaded only when a
  DSN is set), privacy-safe PostHog (server-side forwarding, allow-listed events/properties, no person profiles),
  `APP_SECRET` / `CRON_SECRET`, startup validation for both. QA report: [`QA_REPORT.md`](./QA_REPORT.md).

**Verified (3 December 2026, local environment)** — full figures in [`QA_REPORT.md`](./QA_REPORT.md).

**Not yet verified (needs hosted services)**

- Any journey through real Supabase Auth / PostgREST / Storage (guest pages render only with a project).
- Razorpay Checkout in the browser, real webhooks and refunds (test mode), CSP compatibility with Razorpay's scripts.
- Email delivery through Resend; Supabase Auth emails with the new templates; Vercel Cron execution.

## Post-release-candidate changes (3 December 2026)

- **Guest convenience fee.** Guests pay a fee on top of their gift (`GUEST_FEE_PERCENT`, 0–10, default 2.5%, rounded
  up to the rupee); the couple receives the full gift. The server computes it (`src/features/contributions/fees.ts`);
  guests see it before paying (amount step, review step, Pay button) and on the receipt page and email; couples never
  see it. Migration `20261203150000_guest_fee.sql` adds `contributions.fee_amount` (bounded, immutable, hidden from
  couples); `payments.amount` is gift + fee; refunds apply to the gift first. Admin overview shows "Guest fees
  collected". Details: [`PAYMENT_FLOW.md`](./PAYMENT_FLOW.md) → "Guest convenience fee".
- **Instant sign-up.** With Supabase email confirmation off, sign-up returns a session: the couple goes straight to the
  dashboard and gets the welcome email. With confirmation on, the email flow is unchanged. The setting is chosen in
  [`MANUAL_SETUP.md`](../MANUAL_SETUP.md) §1, step 5.
- **Form fixes.** Side-by-side form fields stay aligned when only one has a hint (e.g. City next to Wedding date);
  onboarding progress shows all seven steps (it previously hid the account step); the empty item photo preview is
  capped near the size guests see on wishlist cards.

**Verified**

| Check                  | Result                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------- |
| `npm test` (Vitest)    | ✅ 340 tests, 28 files — re-run 5 December 2026                                                     |
| `npm run test:db`      | ✅ 134 tests — as reported in commit `0335daf` (3 December); not re-run since                       |
| `npm run test:e2e`     | ✅ 169 passed, 1 skipped by design — as reported in commit `0335daf` (3 December); not re-run since |
| Lint, typecheck, build | ✅ clean — as reported in commit `0335daf` (3 December); not re-run since                           |

## Features built while waiting on launch accounts (5 December 2026)

Everything here needed no outside accounts or approvals. Like the rest of the app, it is tested locally (database, unit,
component and end-to-end suites) and still needs the hosted run in [`MANUAL_SETUP.md`](../MANUAL_SETUP.md) §11.

- **Partner and editor invitations** (`20261205100000_wedding_invitations.sql`, `src/features/members/`,
  `/dashboard/people`, `/invite/[token]`). The owner invites by email as **Partner** (the couple: edit, publish, change the
  address) or **Editor** (content only). The invitee gets an email and the owner also gets a copyable link (useful for
  WhatsApp, and while email isn't configured). The link works for 7 days, only for the invited email, and can be cancelled;
  re-inviting replaces it. Up to 10 people per wedding including open invitations. The owner can remove people; partners
  and editors can leave. Other members get an in-app notification when someone joins. Signed-out invitees can sign in or
  create an account and come straight back to the invitation (sign-up now honours `?next=`, including after email
  confirmation).
- **Wedding switcher.** People who belong to several weddings get "Switch wedding page" in the dashboard sidebar; the
  choice is remembered in an HttpOnly cookie and validated against their memberships on every request.
- **Contributions pagination.** The couple's Contributions page shows 50 per page with Newer/Older links and the total
  (previously the latest 200 only).
- **Admin contributions search** matches any part of the guest email (previously exact match), with LIKE wildcards in the
  search text matched literally.
- **Suspension/restoration emails are retried** by the daily job like other emails, with their original delivery key, and
  only while the account or page is still in that state (an outdated "suspended" email is never sent after a restore).

**Verified (5 December 2026, local environment)**

| Check                                | Result                                                                                                                                                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:db`                    | ✅ 150 tests, 7 files (16 new: owner-only invites, hidden token hash, already-member, replacement, 10-person limit, read by link, accept/wrong account/used/expired/revoked, editors can't publish, remove/leave) |
| Mutation check                       | ✅ dropping the invited-email check or the owner-only check fails 2 tests; migration restored byte-identical                                                                                                      |
| `npm test` (Vitest)                  | ✅ 378 tests, 30 files (members service, invite form, switcher selection, invitation and status-retry emails, sign-up `next`, search pattern)                                                                     |
| `npm run lint` · `npm run typecheck` | ✅ clean                                                                                                                                                                                                          |
| `npm run build`                      | ✅ `/dashboard/people` static shell + streamed content; `/invite/[token]` partial prerender                                                                                                                       |
| `npm run test:e2e`                   | ✅ 177 passed, 1 skipped by design (adds `/dashboard/people` and paged contributions redirects, the invite page's noindex/no-referrer, axe on the invite page)                                                    |

**Not yet verified (needs hosted services):** the full invite → sign-up → accept journey through real Supabase Auth, the
invitation email in real inboxes, and the signed-in People page and switcher in a browser (no fixture harness was used this
time; their logic is covered by the database, unit and component tests).

## Current phase

**Launch preparation** — everything left needs accounts, keys or approvals: follow [`MANUAL_SETUP.md`](../MANUAL_SETUP.md).

## Next tasks

1. Hosted Supabase staging project → `db push` → run the full checklist in `MANUAL_SETUP.md` §11 on staging.
2. Razorpay test keys + webhook → test contributions, failures, refunds, CSP check in the browser console.
3. Resend domain + SMTP → check every email template on real inboxes (Gmail, Outlook, mobile).
4. Settlement model (Razorpay Route) and legal/tax sign-off → live keys with `PAYMENTS_LIVE_APPROVED=true`.
5. Later: automated payouts to couples via Route linked accounts (not built — needs the approved model).
6. Product to confirm the invitation defaults: owner-only invitations, partners can publish, 7-day links, 10 people.

## Known issues and limitations

- **Accounts cannot be created yet in this environment.** The Supabase auth integration is built but no project is configured,
  so auth forms return "Accounts aren't open yet" and the whole couple area redirects to `/login`.
- **Public page status code:** with Cache Components a missing/unpublished `/w/[slug]` (and guest flow pages) render the
  not-found page with `noindex` but HTTP 200 (the shell is already streaming). Kept deliberately: a proxy-level check would
  add a database round trip to every guest page view. No data leaks.
- **Orphaned uploads:** removed by the daily maintenance job after 24 hours (was a known Phase 3 gap).
- **Payouts to couples are not automated.** Money is collected into the platform's Razorpay account; Route linked
  accounts/transfers need the approved settlement model first (`PAYMENT_FLOW.md` §7).
- **Scheduled jobs run daily** on Vercel Hobby (reminders up to ~24 h late, stuck-payment reconciliation daily; guests'
  pending pages reconcile on demand). Hourly on Pro — see `MANUAL_SETUP.md` §5.
- **CSP allows `'unsafe-inline'` scripts** (required by Next.js without nonces; nonces would make every page dynamic).
  Script sources are otherwise limited to this site and Razorpay.
- **Admin "Contributions" search** matches the guest email only (not the guest's name); payments search covers provider
  references.
- **Someone who joined another couple's wedding can't start a separate wedding of their own** from the same account:
  onboarding edits the wedding they're currently managing. Rare (e.g. a planner who is also getting married); they can use
  another account for now.
- **Ownership can't be transferred**, and the owner can't leave their own wedding (support would have to do it in the
  database).
- **Invitations are matched by email**, so an invitee must sign in with exactly the invited address.
- **Rate limits on uploads/slug checks** need `SUPABASE_SECRET_KEY`; without it they are skipped (logged once).
- `NEXT_PUBLIC_APP_URL` is unset locally, so canonical, sitemap and Open Graph URLs point to `http://localhost:3000`.
- No support email or social URLs configured: the Contact page says the inbox opens at launch; the footer shows no social links.
- Privacy Policy and Terms are **drafts** (visibly labelled) and need legal review.
- Photography is interim stock (see licensing notes in `ASSET_CREDITS.md`).
- Static pages revalidate daily because the footer's copyright year is cached for a day — negligible cost, intentional.
- `npm run test:e2e` runs against a production build: run `npm run build` first.
- The database test suite runs on PostgreSQL 16 with a shim; Supabase hosts Postgres 17. No 17-only features are used, but
  hosted verification is still required.
- `proxy.ts` refreshes the session on every non-asset request once Supabase is configured; if this adds noticeable latency to
  static marketing pages, narrow the matcher (Phase 8 performance review).
- Google sign-in is built but disabled (`NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false`) until an OAuth client is configured.
- Seed demo password `EverAfterDemo1` is public in the repo by design; seed must never run outside local/dev databases.

## Decisions log

| Date       | Decision                                                                                                                              | Reason                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-02 | Kept the existing scaffold (Next 16.4.6, Cache Components, Partial Prefetching, shadcn `radix-nova`)                                  | Current, mutually compatible versions; no user work to preserve beyond config                                                |
| 2026-12-02 | Added deeper functional shades of Rosewood/Muted Brown for text and buttons                                                           | Brief colours measure below WCAG AA 4.5:1 for normal text (4.49:1 and 3.75:1)                                                |
| 2026-12-02 | `typedRoutes` enabled                                                                                                                 | Turns "no broken links" into a compile-time guarantee                                                                        |
| 2026-12-02 | CSS-only entrance and scroll animations; `motion` reserved for interaction                                                            | "No unnecessary client-side JavaScript"; reduced-motion safe                                                                 |
| 2026-12-02 | Server-rendered `FundingProgress` instead of Radix Progress on public pages                                                           | Zero JS for the guest-facing meter                                                                                           |
| 2026-12-02 | `wishlist_categories` table, `is_test` flags, refund ledger, status history, `admin_users`, `rate_limits` added to schema design      | Brief requires admin-managed categories, demo/real separation, auditable refunds, server-side roles and rate limits          |
| 2026-12-02 | `PAYMENTS_LIVE_APPROVED` guard on live Razorpay keys                                                                                  | Extra protection against accidental live collection                                                                          |
| 2026-12-02 | Supabase's current key names with legacy fallbacks                                                                                    | Brief: "use current Supabase key naming"                                                                                     |
| 2026-12-02 | Default contribution limits ₹101 – ₹5,00,000                                                                                          | Product assumption pending business confirmation                                                                             |
| 2026-12-02 | `@vitejs/plugin-react` not used                                                                                                       | Peer-dependency conflict; Vite 8's built-in oxc JSX transform is sufficient                                                  |
| 2026-12-02 | Interim photography chosen without identifiable faces where possible                                                                  | Unsplash provides no model releases                                                                                          |
| 2026-12-02 | Built Phase 2 against local PostgreSQL 16 + a Supabase shim instead of waiting for a project                                          | Unblocks schema, RLS and auth work; everything is tested; hosted verification remains a tracked task                         |
| 2026-12-02 | Supabase CLI installed as a dev dependency; `config.jsonc` (CLI 3.x) instead of `config.toml`                                         | Current CLI format; no global install needed                                                                                 |
| 2026-12-02 | Explicit privilege model (revoke all, grant per table/column) rather than relying on Supabase defaults                                | Safe regardless of platform default grants; blocks status/suspension/ownership tampering via the raw API                     |
| 2026-12-02 | Guests read weddings only through security-definer RPCs                                                                               | Exposes exactly the public-safe columns and enforces privacy settings in one place                                           |
| 2026-12-02 | `raised_amount` hidden when amounts are private; `funded_percent` always shown; `contributor_count` follows `show_contributor_names`  | Interpretation of brief §11 privacy controls — confirm with product                                                          |
| 2026-12-02 | Test-adapter rows count towards public funding; admin financial totals will exclude `is_test`                                         | The test adapter cannot run in production, so real pages never contain test rows; developers still see progress              |
| 2026-12-02 | Transactional payment/reservation functions deferred to Phases 5–6                                                                    | Built and tested together with the flows that use them                                                                       |
| 2026-12-02 | Login returns a sanitised redirect path instead of redirecting server-side                                                            | Works with the client form; `next` is validated on the server                                                                |
| 2026-12-02 | `requireAdmin()` responds 404 to non-admins (`forbidden()` is experimental in Next 16)                                                | Does not reveal the admin area                                                                                               |
| 2026-12-02 | Built Phase 3 without a Supabase project; verified with DB tests, a recording client fake and a temporary visual harness              | Same rationale as Phase 2; the harness gave visual/a11y coverage of signed-in screens without shipping test-only routes      |
| 2026-12-02 | Guest view logic moved into shared `private.*_public_view` functions; preview uses the same functions                                 | The preview can never show more than guests see; one place to change privacy rules                                           |
| 2026-12-02 | "Anonymous" hides a guest's name from other guests only; the couple still sees it (labelled)                                          | Lets couples thank guests; matches RLS. **Confirm with product** — Phase 4 guest copy must say this                          |
| 2026-12-02 | `show_contributor_names` labelled "Show who contributed" (names and count)                                                            | Matches the column's intent; Phase 4 applies it to guest names as well as counts                                             |
| 2026-12-02 | Publishing requires ≥ 1 active, visible item, a confirmed email and the couple's role (app rule); unpublish returns the page to draft | Guests never land on an empty page; editors cannot publish (also enforced by DB trigger)                                     |
| 2026-12-02 | Uploads go through a Server Action after browser resizing; 4 MiB cap; `bodySizeLimit` 4.4 MB                                          | Server-side signature validation; fits Vercel's 4.5 MB request limit; re-encoding strips GPS metadata                        |
| 2026-12-02 | Only storage paths and bundled `/images/…` are rendered as wedding images; external URLs never                                        | A third-party image on a public page could track guests                                                                      |
| 2026-12-02 | Minimal `/w/[slug]` shipped in Phase 3 (uncached, no contribution buttons)                                                            | Publishing would otherwise produce a dead link; Phase 4 adds caching and guest actions                                       |
| 2026-12-02 | Couple-voice WhatsApp text (brief §19) for couples; guest-voice text on the public page                                               | The brief's message ("We're getting married") is wrong when a guest shares                                                   |
| 2026-12-02 | Item limits: dream target ₹101–₹1,00,00,000, gift price ₹1–₹1,00,00,000, ≤ 8 suggested amounts within the wedding's limits            | Sanity bounds pending business confirmation                                                                                  |
| 2026-12-02 | Rate limits for couple actions fail open when the secret key or the check is unavailable                                              | Couples' own dashboard availability over strict limiting; guest endpoints will decide separately                             |
| 2026-12-03 | Public page data cached with `"use cache"` + tags; `cacheLife("minutes")` as a safety net                                             | Fast, ISR-like guest pages; reservation expiry changes availability without a write, so pages self-refresh within minutes    |
| 2026-12-03 | Live pending checkouts count against a dream's target (30-minute window)                                                              | Prevents two guests paying for the last rupees at once; abandoned checkouts free capacity automatically                      |
| 2026-12-03 | Last rupees of a dream can be given even below the wedding minimum                                                                    | Otherwise a dream could never be completed                                                                                   |
| 2026-12-03 | Checkout verification confirms the payment with Razorpay's API before recording it (plus independent webhooks)                        | A browser callback or signature alone never marks money paid; robust if webhooks are delayed                                 |
| 2026-12-03 | Late captures are recorded and flagged (`flagged_reason = overfunded`), never discarded or auto-refunded                              | Money that moved must be accounted for; refund policy is a business decision                                                 |
| 2026-12-03 | Guest link tokens derived as HMAC(`APP_SECRET`, id); only SHA-256 stored                                                              | Reminder and receipt emails can include working links; a database leak alone can't produce links                             |
| 2026-12-03 | Webhook payloads stored with payer details redacted (email, phone, card, UPI handle)                                                  | Keeps the audit trail without storing personal payment data                                                                  |
| 2026-12-03 | Razorpay, Resend and PostHog called over REST; only Sentry uses its SDK                                                               | Fewer dependencies; Sentry's SDK handles source mapping/batching that would be costly to reimplement                         |
| 2026-12-03 | Analytics forwarded server-side via `/api/analytics`; no client SDK, no cookies, no person profiles                                   | Privacy (DPDP/GDPR), no third-party script on guest pages, no CSP exceptions                                                 |
| 2026-12-03 | "Payment failed" emails sent by the scheduled job ≥ 30 minutes after failure                                                          | A guest who retries successfully in the same window shouldn't get a failure email                                            |
| 2026-12-03 | Daily cron by default                                                                                                                 | Works on Vercel Hobby; on-demand reconciliation covers guests waiting on a payment                                           |
| 2026-12-03 | Admin roles `admin` (everything) and `support` (read + reports)                                                                       | Least privilege for support staff                                                                                            |
| 2026-12-03 | Guest flows (`/contribute`, `/checkout`, `/reserve`, `/reservation`) in a `(guest)` group with a focused layout, `noindex`            | Transactional pages stay private and distraction-free                                                                        |
| 2026-12-03 | Guests pay a convenience fee on top of their gift (default 2.5%, configurable 0–10%); couples receive the full gift                   | Covers the gateway's 2% + 18% GST, charged on the whole payment. **The rate is a business decision — confirm before launch** |
| 2026-12-03 | Sign-up signs the user in immediately when Supabase email confirmation is off                                                         | Lets the client choose faster sign-up in Supabase settings without a code change; the confirmation flow is unchanged when on |
| 2026-12-05 | Only the owner invites or removes people; partners publish, editors edit content only                                                 | Matches the existing owner-only `wedding_members` policies and the publishing trigger. **Confirm with product**              |
| 2026-12-05 | Invitation links work only for the invited email, for 7 days; re-inviting replaces the link                                           | A forwarded or leaked link is useless to anyone else; same 7-day window as gift holds                                        |
| 2026-12-05 | At most 10 people per wedding, counting open invitations                                                                              | Sanity bound against abuse; generous for a couple, family and a planner. **Confirm with product**                            |
| 2026-12-05 | The owner also sees a copyable invitation link                                                                                        | Couples share on WhatsApp, and invitations work before email (Resend) is configured                                          |
| 2026-12-05 | Wedding switcher choice kept in an HttpOnly cookie, validated against memberships                                                     | No schema change; a tampered value can only pick among the user's own weddings                                               |
| 2026-12-05 | Couple's contributions paged at 50 with an exact count                                                                                | Replaces the 200-row cap; reuses the admin pagination component                                                              |

## Blockers

| Blocker                                                                                 | Blocks                                                                   | Owner                             |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------- |
| Supabase project credentials                                                            | Every hosted verification; accounts; guest pages in production           | Client                            |
| Razorpay test keys + webhook secret                                                     | Test-mode payment run (the simulator works without them)                 | Client                            |
| Settlement model approval (Razorpay Route or alternative), KYC flow, legal/tax sign-off | **Live** payments and payouts to couples                                 | Client management, legal, finance |
| Resend API key + verified domain                                                        | Email delivery (everything else works; deliveries are logged as skipped) | Client                            |
| Production domain, support inbox, licensed photography, lawyer-reviewed Privacy/Terms   | Launch                                                                   | Client                            |

All steps are listed in [`MANUAL_SETUP.md`](../MANUAL_SETUP.md).
