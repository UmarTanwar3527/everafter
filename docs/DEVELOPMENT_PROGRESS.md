# EverAfter — Development Progress

_Last updated: 2 December 2026_

| Phase                           | Status                                                                                  |
| ------------------------------- | --------------------------------------------------------------------------------------- |
| 0 — Inspection and planning     | ✅ Complete                                                                             |
| 1 — Brand and design system     | ✅ Complete                                                                             |
| 2 — Backend foundation          | ✅ Built and tested locally — **hosted Supabase verification pending** (no project yet) |
| 3 — Couple experience           | ✅ Built and tested locally — **end-to-end run with a hosted Supabase project pending** |
| 4 — Guest experience            | Not started                                                                             |
| 5 — Payments                    | Not started (live payments disabled by design)                                          |
| 6 — Physical gifts              | Not started                                                                             |
| 7 — Admin and notifications     | Not started                                                                             |
| 8 — QA and production readiness | Not started                                                                             |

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

## Current phase

**Phase 2–3 sign-off** (connect a hosted Supabase project and run the couple journey end to end), then **Phase 4 — Guest
experience**.

## Next tasks

1. Create the Supabase dev project; add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   `SUPABASE_SECRET_KEY` to `.env.local` (and to the build environment — image hosts are read at build time).
2. `npx supabase link` + `npx supabase db push`; configure auth URLs and templates (`DEPLOYMENT.md` §4).
3. Walk the couple journey manually: register → confirm → onboarding (with photos) → add/reorder/archive items → privacy →
   publish → open `/w/<slug>` signed out → unpublish. Re-run the RLS checks against the project; review the Security Advisor.
4. Phase 4: cache the public page with tag revalidation (and invalidate from every Phase 3 mutation), dream detail pages,
   contribution form, OG images, request-time 404 for unpublished pages.

## Known issues and limitations

- **Accounts cannot be created yet in this environment.** The Supabase auth integration is built but no project is configured,
  so auth forms return "Accounts aren't open yet" and the whole couple area redirects to `/login`.
- **Public page status code:** with Cache Components a missing/unpublished `/w/[slug]` renders the not-found page with
  `noindex` but HTTP 200 (the shell is already streaming). No data leaks; a proxy-level 404 can be added in Phase 4.
- **Orphaned uploads:** a photo uploaded in a form that is then abandoned stays in storage (random, unlisted name). A periodic
  clean-up job is a Phase 8 item.
- **One wedding per dashboard:** a user who belongs to several weddings manages the one where they hold the most rights
  (owner > partner > editor); there is no wedding switcher or partner-invitation flow yet.
- **Contributions list** shows the latest 200 records (no pagination yet).
- **Rate limits on uploads/slug checks** need `SUPABASE_SECRET_KEY`; without it they are skipped (logged once).
- `NEXT_PUBLIC_APP_URL` is unset locally, so canonical, sitemap and Open Graph URLs point to `http://localhost:3000`.
- No support email or social URLs configured: the Contact page says the inbox opens at launch; the footer shows no social links.
- Privacy Policy and Terms are **drafts** (visibly labelled) and need legal review.
- Contact page describes the "Report this page" feature that ships in Phase 7.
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

| Date       | Decision                                                                                                                              | Reason                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 2026-12-02 | Kept the existing scaffold (Next 16.4.6, Cache Components, Partial Prefetching, shadcn `radix-nova`)                                  | Current, mutually compatible versions; no user work to preserve beyond config                                           |
| 2026-12-02 | Added deeper functional shades of Rosewood/Muted Brown for text and buttons                                                           | Brief colours measure below WCAG AA 4.5:1 for normal text (4.49:1 and 3.75:1)                                           |
| 2026-12-02 | `typedRoutes` enabled                                                                                                                 | Turns "no broken links" into a compile-time guarantee                                                                   |
| 2026-12-02 | CSS-only entrance and scroll animations; `motion` reserved for interaction                                                            | "No unnecessary client-side JavaScript"; reduced-motion safe                                                            |
| 2026-12-02 | Server-rendered `FundingProgress` instead of Radix Progress on public pages                                                           | Zero JS for the guest-facing meter                                                                                      |
| 2026-12-02 | `wishlist_categories` table, `is_test` flags, refund ledger, status history, `admin_users`, `rate_limits` added to schema design      | Brief requires admin-managed categories, demo/real separation, auditable refunds, server-side roles and rate limits     |
| 2026-12-02 | `PAYMENTS_LIVE_APPROVED` guard on live Razorpay keys                                                                                  | Extra protection against accidental live collection                                                                     |
| 2026-12-02 | Supabase's current key names with legacy fallbacks                                                                                    | Brief: "use current Supabase key naming"                                                                                |
| 2026-12-02 | Default contribution limits ₹101 – ₹5,00,000                                                                                          | Product assumption pending business confirmation                                                                        |
| 2026-12-02 | `@vitejs/plugin-react` not used                                                                                                       | Peer-dependency conflict; Vite 8's built-in oxc JSX transform is sufficient                                             |
| 2026-12-02 | Interim photography chosen without identifiable faces where possible                                                                  | Unsplash provides no model releases                                                                                     |
| 2026-12-02 | Built Phase 2 against local PostgreSQL 16 + a Supabase shim instead of waiting for a project                                          | Unblocks schema, RLS and auth work; everything is tested; hosted verification remains a tracked task                    |
| 2026-12-02 | Supabase CLI installed as a dev dependency; `config.jsonc` (CLI 3.x) instead of `config.toml`                                         | Current CLI format; no global install needed                                                                            |
| 2026-12-02 | Explicit privilege model (revoke all, grant per table/column) rather than relying on Supabase defaults                                | Safe regardless of platform default grants; blocks status/suspension/ownership tampering via the raw API                |
| 2026-12-02 | Guests read weddings only through security-definer RPCs                                                                               | Exposes exactly the public-safe columns and enforces privacy settings in one place                                      |
| 2026-12-02 | `raised_amount` hidden when amounts are private; `funded_percent` always shown; `contributor_count` follows `show_contributor_names`  | Interpretation of brief §11 privacy controls — confirm with product                                                     |
| 2026-12-02 | Test-adapter rows count towards public funding; admin financial totals will exclude `is_test`                                         | The test adapter cannot run in production, so real pages never contain test rows; developers still see progress         |
| 2026-12-02 | Transactional payment/reservation functions deferred to Phases 5–6                                                                    | Built and tested together with the flows that use them                                                                  |
| 2026-12-02 | Login returns a sanitised redirect path instead of redirecting server-side                                                            | Works with the client form; `next` is validated on the server                                                           |
| 2026-12-02 | `requireAdmin()` responds 404 to non-admins (`forbidden()` is experimental in Next 16)                                                | Does not reveal the admin area                                                                                          |
| 2026-12-02 | Built Phase 3 without a Supabase project; verified with DB tests, a recording client fake and a temporary visual harness              | Same rationale as Phase 2; the harness gave visual/a11y coverage of signed-in screens without shipping test-only routes |
| 2026-12-02 | Guest view logic moved into shared `private.*_public_view` functions; preview uses the same functions                                 | The preview can never show more than guests see; one place to change privacy rules                                      |
| 2026-12-02 | "Anonymous" hides a guest's name from other guests only; the couple still sees it (labelled)                                          | Lets couples thank guests; matches RLS. **Confirm with product** — Phase 4 guest copy must say this                     |
| 2026-12-02 | `show_contributor_names` labelled "Show who contributed" (names and count)                                                            | Matches the column's intent; Phase 4 applies it to guest names as well as counts                                        |
| 2026-12-02 | Publishing requires ≥ 1 active, visible item, a confirmed email and the couple's role (app rule); unpublish returns the page to draft | Guests never land on an empty page; editors cannot publish (also enforced by DB trigger)                                |
| 2026-12-02 | Uploads go through a Server Action after browser resizing; 4 MiB cap; `bodySizeLimit` 4.4 MB                                          | Server-side signature validation; fits Vercel's 4.5 MB request limit; re-encoding strips GPS metadata                   |
| 2026-12-02 | Only storage paths and bundled `/images/…` are rendered as wedding images; external URLs never                                        | A third-party image on a public page could track guests                                                                 |
| 2026-12-02 | Minimal `/w/[slug]` shipped in Phase 3 (uncached, no contribution buttons)                                                            | Publishing would otherwise produce a dead link; Phase 4 adds caching and guest actions                                  |
| 2026-12-02 | Couple-voice WhatsApp text (brief §19) for couples; guest-voice text on the public page                                               | The brief's message ("We're getting married") is wrong when a guest shares                                              |
| 2026-12-02 | Item limits: dream target ₹101–₹1,00,00,000, gift price ₹1–₹1,00,00,000, ≤ 8 suggested amounts within the wedding's limits            | Sanity bounds pending business confirmation                                                                             |
| 2026-12-02 | Rate limits for couple actions fail open when the secret key or the check is unavailable                                              | Couples' own dashboard availability over strict limiting; guest endpoints will decide separately                        |

## Blockers

| Blocker                                                                                 | Blocks                                                                      | Owner                             |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------- |
| Supabase project credentials (dev project first)                                        | Phase 2–3 sign-off (live auth, uploads, end-to-end couple journey)          | Client / team lead                |
| Google OAuth client (optional)                                                          | "Continue with Google"                                                      | Client / team lead                |
| Razorpay test keys and webhook secret                                                   | Phase 5 end-to-end testing (the simulated adapter can proceed without them) | Client                            |
| Settlement model approval (Razorpay Route or alternative), KYC flow, legal/tax sign-off | **Live** payments only                                                      | Client management, legal, finance |
| Resend API key + verified domain                                                        | Phase 7 email delivery                                                      | Client                            |
| Production domain, support email, social accounts, licensed photography                 | Launch                                                                      | Client                            |
