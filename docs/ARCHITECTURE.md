# EverAfter — Architecture

> **Update (3 December 2026):** Phases 4–8 are built and tested locally — see `DEVELOPMENT_PROGRESS.md`, `QA_REPORT.md` and, for launch steps, `../MANUAL_SETUP.md`. Sections below marked "Planned" for Phases 4–8 are now implemented as described there.

> Status legend: **Built** = implemented and verified · **Planned** = designed, not yet implemented.
> Keep this document in sync with the code; update it in the same change that alters the architecture.

## 1. Stack

| Layer                     | Choice                                                                                                              | Version (installed)       | Status                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------- |
| Framework                 | Next.js App Router, Turbopack, **Cache Components + Partial Prefetching**                                           | 16.4.6                    | Built                                                      |
| UI runtime                | React                                                                                                               | 19.3.0                    | Built                                                      |
| Language                  | TypeScript (`strict`)                                                                                               | 5.9                       | Built                                                      |
| Styling                   | Tailwind CSS v4 (CSS-first config in `globals.css`)                                                                 | 4.3.3                     | Built                                                      |
| Components                | shadcn/ui (`radix-nova` style, Radix primitives), `cn` class merger                                                 | shadcn 4.23               | Built                                                      |
| Icons                     | lucide-react                                                                                                        | 1.86                      | Built                                                      |
| Animation                 | CSS (tw-animate-css, scroll-driven) first; `motion` (Framer Motion successor) for interactive pieces                | motion 14                 | Built (CSS)                                                |
| Forms / validation        | React Hook Form + Zod 4 (`@hookform/resolvers`)                                                                     | RHF 7.92, Zod 4.6         | Built                                                      |
| Database / Auth / Storage | Supabase (Postgres, Auth, Storage) via `@supabase/ssr` 0.12 + `@supabase/supabase-js` 2.120; Supabase CLI 3.5 (dev) | —                         | Built (Phases 2–3) — not yet connected to a hosted project |
| Payments                  | Provider interface; Razorpay adapter + test adapter                                                                 | —                         | Planned (Phase 5)                                          |
| Email                     | Resend                                                                                                              | —                         | Planned (Phase 7)                                          |
| Analytics / errors        | PostHog, Sentry                                                                                                     | —                         | Planned (Phase 8)                                          |
| Tests                     | Vitest + RTL (jsdom), Playwright                                                                                    | Vitest 5, Playwright 1.65 | Built (tooling)                                            |
| Hosting                   | Vercel                                                                                                              | —                         | Planned                                                    |

Runtime: Node.js 24 LTS, npm 11.

## 2. Next.js 16 specifics that shape the design

- **Cache Components is on.** Anything that reads runtime data (`cookies()`, `headers()`, `params`,
  `searchParams`, uncached DB reads) must sit inside `<Suspense>` or a `"use cache"` scope, otherwise
  the build fails validation. Marketing pages are fully static; dashboards stream behind Suspense.
- **`proxy.ts` replaces `middleware.ts`** (Node runtime only). Used for Supabase session refresh and
  _optimistic_ redirects. It is never the only authorisation check.
- **Request APIs are async-only** (`await params`, `await cookies()`).
- **Revalidation:** `updateTag(tag)` in Server Actions for read-your-writes; `revalidateTag(tag, profile)`
  elsewhere (the one-argument form is deprecated).
- **`next/image` defaults changed:** `qualities` defaults to `[75]`; local images with query strings need
  `localPatterns`. We configure `images` explicitly in `next.config.ts`.

## 3. Folder structure

```text
src/
├── app/
│   ├── (marketing)/        Public marketing site (static). Shares SiteHeader/SiteFooter layout.
│   ├── (auth)/             /login, /register, /forgot-password, /verify-email, /reset-password
│   ├── (dashboard)/        Couple dashboard: layout (sidebar/sheet nav) + dashboard/{wedding,wishlist,contributions,gifts,settings}
│   ├── (onboarding)/       Focused layout + onboarding/{couple,details,customise,first-item,preview,publish}
│   ├── w/[slug]/           Public wedding page (minimal in Phase 3; completed in Phase 4)
│   ├── contribute/ checkout/ reserve/ reservation/   Guest flows (Phases 4–6)
│   ├── admin/              Admin area (Phase 7)
│   ├── api/                Route Handlers (webhooks, public JSON endpoints)
│   ├── layout.tsx          Root layout: fonts, metadata base, skip link
│   ├── not-found.tsx, global-error.tsx, sitemap.ts, robots.ts, icon.svg, opengraph-image.jpg
├── components/
│   ├── ui/                 shadcn primitives restyled + FormField, Alert
│   ├── brand/              Wordmark
│   ├── layout/             Container, Section, SiteHeader, NavLinks, MobileNav, SiteFooter, StatusMessage
│   ├── marketing/          Homepage sections (home/), PageIntro, CtaBand, LegalDocument
│   ├── auth/               Auth forms (client), PasswordInput, GoogleSignInButton
│   ├── dashboard/          Nav, account panel, page header, stat cards, activity, share panel, publish controls, dialogs
│   ├── wedding/            WeddingPageView (guest view, also the preview) + couple/details/customise/privacy/slug forms
│   ├── wishlist/           DreamCard, GiftCard, FundingProgress, ItemForm, WishlistManager, AmountChipsField, thumbnails
│   ├── media/ onboarding/ forms/   ImageUploadField · OnboardingProgress, step UI · FormActions, FormFeedback
│   ├── contribution/ gifts/        (later phases)
├── content/                Static marketing copy: categories, FAQ, clearly-labelled sample wishlist
├── features/               Business logic per domain: schemas, server actions, queries, services
│   ├── auth/               schemas.ts (Zod), actions.ts (Server Actions), service.ts (Supabase / unavailable),
│   │                       session.ts (Data Access Layer), confirm-handler.ts (email-link + OAuth completion)
│   ├── weddings/           access.ts (DAL), queries.ts, service.ts, actions.ts, schemas.ts, slug.ts, onboarding.ts, share.ts,
│   │                       public-view.ts (guest view types), mappers.ts, types.ts
│   ├── wishlist/           queries.ts, service.ts, actions.ts, schemas.ts, form-defaults.ts, types.ts
│   ├── media/              image-validation.ts (signatures, limits), service.ts (upload/clean-up), actions.ts
│   ├── account/            profile name, password-reset email
│   ├── contributions/ payments/ reservations/ notifications/   (later phases)
├── lib/
│   ├── money.ts            Paise ⇄ rupees, INR formatting, funding maths (pure, unit-tested)
│   ├── dates.ts, media.ts  en-IN date formatting · storage path → URL (only our bucket and bundled images)
│   ├── validation/rupees.ts  "1,50,000" → paise parsing shared by every amount field
│   ├── images/prepare-upload.ts  browser resize + EXIF stripping before upload
│   ├── action-result.ts    Typed `{ ok, data } | { ok, error }` result + Zod error mapping
│   ├── utils.ts            `cn()` re-export
│   ├── supabase/           server.ts (user client, RLS), client.ts (browser), admin.ts (secret key, server-only),
│   │                       public.ts (anonymous, cookie-less), proxy.ts (session refresh), config.ts, errors.ts
│   ├── security/           redirects.ts (open-redirect protection), rate-limit.ts (check_rate_limit wrapper)
│   ├── payments/ email/    (later phases)
├── config/                 site.ts (brand/nav/links), env.ts (server, validated), public-env.ts,
│                           images.ts (photo registry + alt text), contributions.ts (amount defaults),
│                           routes.ts (protected prefixes, post-sign-in destination)
├── types/database.ts       Generated from migrations (`npm run db:types`) — do not edit
├── proxy.ts                Session refresh + optimistic route protection
├── instrumentation.ts      Startup env validation (and Sentry in Phase 8)
supabase/                   config.jsonc (CLI 3.x format), migrations/ (10 files), seed.sql (dev only)
scripts/                    test-db.sh (disposable Postgres), db-types.mjs, db/lib.mjs
tests/                      unit/ (Vitest), db/ (RLS + constraints, needs Postgres), e2e/ (Playwright)
docs/                       This documentation set
```

**Separation rule:** `components/` render; `features/` decide; `lib/` integrates. Pages compose
components and call feature-level queries/actions — they never talk to Supabase or Razorpay directly.

## 4. Rendering strategy

| Surface                         | Rendering                                                                                                                | Caching / freshness                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- |
| Marketing pages                 | Static prerender                                                                                                         | Rebuilt on deploy                                                                                        |
| Public wedding page `/w/[slug]` | Phase 3: static shell + per-request data via the anonymous client. Phase 4: `"use cache"`, `cacheTag('wedding:<id>')`    | Phase 4: invalidated on wedding/wishlist edits (`updateTag`) and on confirmed payments (`revalidateTag`) |
| Funding progress                | Derived from `paid` contributions only                                                                                   | Same tag as the wedding; short `cacheLife` as a safety net                                               |
| Dashboard / onboarding / admin  | Static shell (layout, headings, skeletons) + per-user content streamed behind `<Suspense>`; active nav state streams too | Never shared-cached (session-specific). Mutations call `refresh()` so every Server Component re-renders  |
| Webhooks / payment APIs         | Route Handlers (`POST`)                                                                                                  | Never cached                                                                                             |

## 5. Authentication and authorisation (Built — Phase 2)

1. **Supabase Auth** (email + password, optional Google). Sessions in HTTP-only cookies via `@supabase/ssr`.
2. **`proxy.ts`** refreshes the session cookie and performs optimistic redirects for `/dashboard/*` and `/admin/*`.
3. **Data Access Layer** (`src/features/auth/session.ts`, `src/features/weddings/access.ts`, `server-only`): `getCurrentUser()`
   (verified via the Auth server, memoised per request), `requireUser()`, `requireAdmin()`, `requireWedding()` (dashboard pages;
   no wedding → onboarding), `requireOnboardingStep(n)` (step unlocked?), and `authoriseUser()` / `authoriseWedding()` which return
   results instead of redirecting, for Server Actions. Every protected page, Server Action and Route Handler calls one of these first.
4. **Postgres RLS** is the final line of defence — even a bug in the DAL cannot read another couple's data
   with the user-scoped client.
5. The **secret (service-role) key** is used only via `createSupabaseAdminClient()` in `server-only` modules for webhooks,
   admin operations and guarded RPCs. It is never imported into client components (enforced by `import "server-only"`).
6. **Without Supabase configured** the app degrades safely: auth actions report that accounts are not open, protected routes
   redirect to `/login`, and the marketing site is unaffected.
7. **Auth routes:** `/auth/confirm` and `/auth/callback` complete emailed links (token-hash or PKCE code) and OAuth, then continue to
   a sanitised `next` path; `/verify-email` and `/reset-password` complete the flows.

## 6. Couple experience (Built — Phase 3)

**Request path for a dashboard mutation** (e.g. saving a wishlist item):

```text
Client form (React Hook Form + Zod, instant feedback; raw values sent)
  → Server Action (features/*/actions.ts): Zod re-validation → authoriseWedding() (DAL)
  → service (features/*/service.ts): business rules (ownership of photo paths, contribution limits, item type fixed,
    archive-instead-of-delete, publish preconditions) using the user-scoped Supabase client
  → Postgres: RLS + column grants + triggers (final authority)
  → refresh() so the page and the dashboard chrome re-render with saved data
```

**Reads** use security-definer RPCs that check membership (`get_dashboard_wishlist`, `get_wedding_stats`,
`get_wedding_activity`, `get_wedding_preview`, `get_wishlist_preview`) or plain RLS-scoped selects (contributions, reservations).
Money figures always come from the database's single definition of verified funding (`private.wishlist_funding`).

**Onboarding** stores the furthest unlocked step in `weddings.onboarding_step` (1–7). Step 2 creates the wedding (slug from the
names via `first_available_slug`, retried on a concurrent duplicate). Pages call `requireOnboardingStep(n)`, so steps can be
revisited but not skipped; unlocking never moves backwards.

**Photo uploads**

```text
<input type=file> → prepareImageForUpload (browser: resize ≤ 2400 px, re-encode WebP/JPEG → strips EXIF/GPS)
  → uploadImageAction (Server Action, ≤ 4 MiB, rate-limited) → signature check (JPEG/PNG/WebP/AVIF)
  → Storage `wedding-media` at weddings/<wedding-id>/<uuid>.<ext> (users/<user-id>/… before the wedding exists)
  → path returned to the form → saved with the form after an ownership check → replaced files removed (best effort)
```

`mediaUrl()` renders only paths in our bucket and bundled `/images/…`; `next.config.ts` allows exactly that bucket on the
configured Supabase host for image optimisation.

## 7. Data flow — guest contribution (Planned — Phase 4/5)

```mermaid
sequenceDiagram
  participant G as Guest browser
  participant A as Server Action / Route Handler
  participant DB as Postgres (Supabase)
  participant P as Payment provider
  G->>A: amount, name, email, message, anonymous
  A->>A: Zod validation + rate limit
  A->>DB: rpc create_pending_contribution (locks item row, checks limits/overfunding)
  A->>P: create order (amount in paise, receipt = contribution id)
  A-->>G: safe checkout payload (order id, public key id)
  G->>P: completes checkout
  G->>A: POST /api/payments/verify (signature)
  A->>A: verify HMAC signature → mark "verified by client" (not yet paid)
  P->>A: POST /api/webhooks/razorpay (payment.captured)
  A->>A: verify webhook signature
  A->>DB: rpc record_payment_event (idempotent on provider_event_id) → contribution paid
  A->>A: revalidateTag(wedding) · enqueue notifications (after())
```

Funding totals are computed from `contributions.status = 'paid'` (minus refunds), never from redirects.

## 8. Integration boundaries

| Integration | Interface                                                                                                    | Rule                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Payments    | `PaymentProvider` (`createOrder`, `verifyCheckoutSignature`, `verifyWebhook`, `parseWebhookEvent`, `refund`) | App code imports `payment-service.ts`, never `razorpay-provider.ts`            |
| Email       | `NotificationService.send(event)`                                                                            | Fire-and-forget after commit; failures logged, never roll back financial state |
| Storage     | `uploadImage()` / `removeReplacedImages()` (`src/features/media/service.ts`)                                 | Validates signature/size server-side; random object keys; own folders only     |
| Analytics   | `track(event, props)` wrapper                                                                                | Strips PII; no emails, no amounts tied to identities                           |

## 9. Configuration

- `src/config/env.ts` validates environment variables with Zod. `instrumentation.ts` runs the check once
  at server start, prints which integrations are configured, and fails fast on invalid combinations
  (e.g. `PAYMENTS_ENABLED=true` without provider secrets, live keys without `PAYMENTS_LIVE_APPROVED`).
- `src/config/site.ts` holds brand copy, navigation and optional contact/social links (rendered only when set).
- `src/config/images.ts` is the single registry of photography with alt text; see `ASSET_CREDITS.md`.

## 10. Design system

See [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) for tokens, typography, contrast decisions and component rules.

## 11. Conventions

See [`CONVENTIONS.md`](./CONVENTIONS.md).
