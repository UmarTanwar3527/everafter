# EverAfter — Project Plan

> Source of truth for scope: [`PROJECT_BRIEF.md`](../PROJECT_BRIEF.md).
> Live status of each phase: [`DEVELOPMENT_PROGRESS.md`](./DEVELOPMENT_PROGRESS.md).

EverAfter is a premium wedding wishlist and group-gifting platform for the Indian market (INR).
Couples publish a personalised wedding page with **cash dreams** (group-funded) and **physical gifts**
(reservable); guests contribute or reserve without creating an account.

---

## 1. Delivery approach

- Build in the nine phases below, one at a time, keeping the app runnable at the end of each.
- After every phase: `npm run lint` → `npm run typecheck` → `npm test` → `npm run build` → manual
  check in a browser → update docs and `DEVELOPMENT_PROGRESS.md`.
- Anything that needs external credentials or provider approval is built behind a provider
  interface, documented as a blocker, and **never** faked as working.

## 2. Phases, deliverables and checklists

### Phase 0 — Inspection and planning

- [x] Inspect workspace, Node.js, package manager and existing scaffold
- [x] Read the bundled Next.js 16 docs for breaking changes (Cache Components, `proxy.ts`, async request APIs)
- [x] Documentation set in `docs/`
- [x] Coding conventions (`docs/CONVENTIONS.md`)
- [x] Environment template (`.env.example`) and validated config module
- [x] Tooling: Prettier, Vitest + React Testing Library, Playwright, `typecheck` script

### Phase 1 — Brand and design system

- [x] Fonts (Playfair Display, Inter, Cormorant Garamond via `next/font`)
- [x] Colour tokens as CSS variables mapped to Tailwind + shadcn semantics (contrast-checked)
- [x] Buttons, inputs, textarea, labels, form fields, cards, dialogs, sheets, badges, progress, accordion
- [x] Site header with responsive mobile menu, footer, page layout primitives
- [x] Homepage (all nine sections from the brief)
- [x] Marketing pages: How it works, Inspiration, About, FAQ, Contact, Privacy (draft), Terms (draft)
- [x] Auth page shells (login / register / forgot password) with full validation; service wiring in Phase 2–3
- [x] Not-found and error states, sitemap, robots, base metadata

### Phase 2 — Backend foundation

- [x] `@supabase/ssr` clients (server, browser, secret-key admin — server-only) and `proxy.ts` session refresh
- [x] SQL migrations for every table in `DATABASE_SCHEMA.md` (UUID PKs, `timestamptz`, `bigint` paise)
- [x] Check constraints, foreign keys, indexes, `updated_at` triggers, audit tables, immutability/no-delete triggers
- [x] RLS on every table, explicit privileges, public-safe RPCs
- [x] Storage bucket and policies for wedding media
- [x] Generated database types (`npm run db:types` — Supabase CLI against the migrations)
- [x] Dev-only seed data (Rahul & Priya, clearly labelled)
- [x] RLS/constraint test suite (`npm run test:db`, PostgreSQL + Supabase shim)
- [x] Authentication: Supabase-backed register / sign-in / reset / resend / sign-out, `/auth/confirm`, `/auth/callback`,
      `/verify-email`, `/reset-password`, Data Access Layer (`requireUser`, `requireAdmin`), open-redirect protection
- [ ] **Connect a hosted Supabase project**, `db push`, configure auth settings/templates, and re-verify RLS and the auth
      flows end to end — _blocked: no project credentials yet_

### Phase 3 — Couple experience

- [x] Registration, login, logout, email verification, password reset (Phase 2 wiring) now landing on `/dashboard`; signed-in
      visitors skip `/login`/`/register`; suspended-account message
- [x] Google OAuth built behind `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` — _off until an OAuth client is configured_
- [x] `proxy.ts` session refresh + optimistic protection of `/dashboard`, `/onboarding`, `/admin`; DAL `requireWedding()`,
      `requireOnboardingStep()`, `authoriseWedding()` for real checks
- [x] 7-step resumable onboarding (account → couple → details → customise → first item → preview → publish)
- [x] Slug generation with duplicate handling (`first_available_slug`, retry on races), live availability check, editing
- [x] Dashboard overview (real aggregates only: `get_wedding_stats`, `get_wedding_activity`), wedding management, photo uploads
- [x] Wishlist CRUD, reorder (atomic), activate/deactivate, mark complete, archive-not-delete, restore
- [x] Privacy settings and contribution limits; publish / unpublish with server-side rules
- [x] Read-only contributions and gift-reservation records (management arrives with Phases 5–6)
- [x] Couple preview identical to the guest view; minimal public `/w/[slug]` page (Phase 4 completes it)
- [ ] **Run the couple journey end to end on a hosted Supabase project** (uploads, auth emails, publish) — _blocked: no project_

### Phase 4 — Guest experience

- [ ] `/w/[slug]` public page: caching with tag revalidation (a minimal uncached version shipped in Phase 3), request-time 404
      for unpublished pages, `/w/[slug]/dream/[id]`
- [ ] Contribution form (suggested + custom amounts, limits, anonymity, message), review step
- [ ] Privacy settings respected everywhere; WhatsApp share + copy link
- [ ] Dynamic metadata, OG images, `noindex` unless the couple opts in

### Phase 5 — Payments

- [ ] Provider-independent interface (`src/lib/payments/`)
- [ ] Test adapter (clearly labelled simulated transactions, never available in live mode)
- [ ] Razorpay adapter: orders, checkout signature verification, webhook verification
- [ ] Atomic contribution creation with overfunding guard (Postgres function, row lock)
- [ ] Idempotent webhook processing (unique provider event IDs), auditable status history
- [ ] Refund ledger; funding totals from verified payments only
- [ ] Live activation checklist (`PAYMENT_FLOW.md`)

### Phase 6 — Physical gifts

- [ ] Atomic reservations (partial unique index + function), hashed tokens, expiry
- [ ] Reservation page by token, cancel, mark purchased (labelled _guest-confirmed, unverified_)
- [ ] Couple gift management; concurrency tests

### Phase 7 — Admin and notifications

- [ ] `admin_users` role table checked server-side; admin layout + overview
- [ ] Users / weddings (search, suspend), payments (search by provider ref, reconcile), reports
- [ ] Resend integration, branded templates, central notification service (failures never roll back payments)

### Phase 8 — QA and production readiness

- [ ] Unit, integration, E2E suites for every scenario listed in brief §22
- [ ] Security audit (secret exposure, cross-tenant access, rate limits), responsive audit
- [ ] SEO, performance (images, JS budget, CLS), Sentry, PostHog (privacy-safe events)
- [ ] Deployment configuration and QA report

## 3. Milestones

| Milestone              | Phases | Outcome                                                          |
| ---------------------- | ------ | ---------------------------------------------------------------- |
| M1 — Brand foundation  | 0–1    | Marketing site and design system running locally                 |
| M2 — Couples can build | 2–3    | Accounts, onboarding, wishlist management on a real database     |
| M3 — Guests can give   | 4–6    | Public pages, test-mode contributions, reservations              |
| M4 — Operable platform | 7      | Admin tools, email notifications                                 |
| M5 — Release candidate | 8      | Tests, audits, deployment docs; live payments still **disabled** |

## 4. Dependencies

| Dependency                                                        | Needed from          | Status                                                                                                                         |
| ----------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Supabase project (URL, publishable key, secret key)               | Phase 2–3 sign-off   | **Missing.** Phases 2–3 built and tested without it (local Postgres + shim); live auth, uploads and the couple journey need it |
| Google OAuth client (optional)                                    | Phase 3              | Not configured — feature built and disabled by flag                                                                            |
| Razorpay test-mode keys + webhook secret                          | Phase 5              | Not configured                                                                                                                 |
| Razorpay Route / marketplace approval, settlement model, KYC flow | Before live payments | **Business/legal decision required**                                                                                           |
| Resend API key + verified sending domain                          | Phase 7              | Not configured                                                                                                                 |
| PostHog project key, Sentry DSN                                   | Phase 8              | Not configured                                                                                                                 |
| Production domain, support email, social accounts                 | Before launch        | Not provided                                                                                                                   |
| Licensed brand photography                                        | Before launch        | Interim Unsplash images in use — see `ASSET_CREDITS.md`                                                                        |

## 5. Technical risks

| Risk                                                              | Impact                                    | Mitigation                                                                                                                                                                                                                     |
| ----------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Settlement model for third-party (couple) payouts is not approved | Cannot take live money                    | Payments behind `PAYMENTS_ENABLED=false`; Route-style linked accounts designed in; activation checklist                                                                                                                        |
| Overfunding / double counting under concurrent payments           | Financial inaccuracy                      | Totals derived from `paid` rows only; guarded Postgres functions with row locks; idempotent webhooks                                                                                                                           |
| Simultaneous gift reservations                                    | Two guests buy the same gift              | Partial unique index on active reservations + atomic function                                                                                                                                                                  |
| RLS mistakes leaking contributions or guest emails                | Privacy breach                            | Deny-by-default RLS, no public `SELECT` on sensitive tables, public views expose only safe columns, automated RLS tests                                                                                                        |
| Cache Components + per-user data                                  | Stale or leaked personalised data         | Never `use cache` around session-specific reads; dashboards stream behind `<Suspense>`; public pages tag-revalidated                                                                                                           |
| Next.js 16 APIs differ from older docs/examples                   | Subtle bugs                               | Read `node_modules/next/dist/docs` before using an API; `proxy.ts` not `middleware.ts`                                                                                                                                         |
| No local Supabase (no Docker)                                     | Can't run the full Supabase stack locally | **Mitigated:** disposable PostgreSQL 16 cluster + Supabase shim (`npm run db:start`, `npm run test:db`); Supabase CLI installed via npm. Residual risk: shim differences from real Supabase until verified on a hosted project |
| Stock photography with identifiable people                        | Model-release / endorsement risk          | Interim images chosen without identifiable faces where possible; replace with licensed shoots before launch                                                                                                                    |
| Regulatory (RBI payment aggregator rules, DPDP Act 2023, GST/tax) | Launch blocker                            | Flagged in `SECURITY.md` / `PAYMENT_FLOW.md`; needs legal and finance sign-off                                                                                                                                                 |
