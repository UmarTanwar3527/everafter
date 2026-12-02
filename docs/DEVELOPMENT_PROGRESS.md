# EverAfter — Development Progress

_Last updated: 2 December 2026_

| Phase                           | Status                                                           |
| ------------------------------- | ---------------------------------------------------------------- |
| 0 — Inspection and planning     | ✅ Complete                                                      |
| 1 — Brand and design system     | ✅ Complete                                                      |
| 2 — Backend foundation          | ⏸ Not started — **blocked** on a Supabase project (see Blockers) |
| 3 — Couple experience           | Not started                                                      |
| 4 — Guest experience            | Not started                                                      |
| 5 — Payments                    | Not started (live payments disabled by design)                   |
| 6 — Physical gifts              | Not started                                                      |
| 7 — Admin and notifications     | Not started                                                      |
| 8 — QA and production readiness | Not started                                                      |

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

## Current phase

**Phase 2 — Backend foundation.** Ready to start as soon as a Supabase project (or Docker for a local stack) is available.

## Next tasks

1. Provision Supabase dev project; add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` to `.env.local`.
2. Install `@supabase/supabase-js` + `@supabase/ssr`; create server/browser/admin clients and `proxy.ts` session refresh.
3. Write migrations from `DATABASE_SCHEMA.md` (tables, constraints, indexes, triggers, RLS, storage, functions).
4. Seed data (dev only), generated types, RLS test suite.
5. Replace the `unavailableAuthService` with the Supabase implementation; add `/verify-email`, `/reset-password`, `/auth/callback`.

## Known issues and limitations

- **Accounts cannot be created yet.** Auth forms validate fully but the service returns `SERVICE_UNAVAILABLE` until Phase 2–3.
- `NEXT_PUBLIC_APP_URL` is unset locally, so canonical, sitemap and Open Graph URLs point to `http://localhost:3000`.
- No support email or social URLs configured: the Contact page says the inbox opens at launch; the footer shows no social links.
- Privacy Policy and Terms are **drafts** (visibly labelled) and need legal review.
- Contact page describes the "Report this page" feature that ships in Phase 7.
- Photography is interim stock (see licensing notes in `ASSET_CREDITS.md`).
- Static pages revalidate daily because the footer's copyright year is cached for a day — negligible cost, intentional.
- `npm run test:e2e` runs against a production build: run `npm run build` first.
- The `Dialog` primitive is styled but not yet used (first use: destructive confirmations in Phase 3).

## Decisions log

| Date       | Decision                                                                                                                         | Reason                                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 2026-12-02 | Kept the existing scaffold (Next 16.4.6, Cache Components, Partial Prefetching, shadcn `radix-nova`)                             | Current, mutually compatible versions; no user work to preserve beyond config                                       |
| 2026-12-02 | Added deeper functional shades of Rosewood/Muted Brown for text and buttons                                                      | Brief colours measure below WCAG AA 4.5:1 for normal text (4.49:1 and 3.75:1)                                       |
| 2026-12-02 | `typedRoutes` enabled                                                                                                            | Turns "no broken links" into a compile-time guarantee                                                               |
| 2026-12-02 | CSS-only entrance and scroll animations; `motion` reserved for interaction                                                       | "No unnecessary client-side JavaScript"; reduced-motion safe                                                        |
| 2026-12-02 | Server-rendered `FundingProgress` instead of Radix Progress on public pages                                                      | Zero JS for the guest-facing meter                                                                                  |
| 2026-12-02 | `wishlist_categories` table, `is_test` flags, refund ledger, status history, `admin_users`, `rate_limits` added to schema design | Brief requires admin-managed categories, demo/real separation, auditable refunds, server-side roles and rate limits |
| 2026-12-02 | `PAYMENTS_LIVE_APPROVED` guard on live Razorpay keys                                                                             | Extra protection against accidental live collection                                                                 |
| 2026-12-02 | Supabase's current key names with legacy fallbacks                                                                               | Brief: "use current Supabase key naming"                                                                            |
| 2026-12-02 | Default contribution limits ₹101 – ₹5,00,000                                                                                     | Product assumption pending business confirmation                                                                    |
| 2026-12-02 | `@vitejs/plugin-react` not used                                                                                                  | Peer-dependency conflict; Vite 8's built-in oxc JSX transform is sufficient                                         |
| 2026-12-02 | Interim photography chosen without identifiable faces where possible                                                             | Unsplash provides no model releases                                                                                 |

## Blockers

| Blocker                                                                                 | Blocks                                                                      | Owner                             |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------- |
| Supabase project credentials (or Docker + Supabase CLI for local development)           | Phase 2 onwards                                                             | Client / team lead                |
| Razorpay test keys and webhook secret                                                   | Phase 5 end-to-end testing (the simulated adapter can proceed without them) | Client                            |
| Settlement model approval (Razorpay Route or alternative), KYC flow, legal/tax sign-off | **Live** payments only                                                      | Client management, legal, finance |
| Resend API key + verified domain                                                        | Phase 7 email delivery                                                      | Client                            |
| Production domain, support email, social accounts, licensed photography                 | Launch                                                                      | Client                            |
