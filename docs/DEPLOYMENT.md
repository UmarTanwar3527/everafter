# EverAfter — Deployment

> **Update (3 December 2026):** Phases 4–8 are built and tested locally — see `DEVELOPMENT_PROGRESS.md`, `QA_REPORT.md` and, for launch steps, `../MANUAL_SETUP.md`. Sections below marked "Planned" for Phases 4–8 are now implemented as described there.

> Local setup and the database workflow reflect the current code (Phase 3). The hosted-Supabase steps in §4 are the
> intended process; they have not yet been executed because no Supabase project exists. Vercel steps (§5) are the target process.

## 1. Prerequisites

| Tool                  | Version used in development                                                                        |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| Node.js               | 24 LTS (24.16)                                                                                     |
| npm                   | 11                                                                                                 |
| Supabase CLI          | Installed as a dev dependency (`npx supabase …`, v3.5). Docker is only needed for `supabase start` |
| PostgreSQL 15+ server | For database tests without Docker (`brew install postgresql@16`)                                   |
| Playwright browsers   | `npx playwright install chromium` (or use installed Chrome — the config falls back to it)          |

## 2. Local development

```bash
npm install
cp .env.example .env.local      # fill values as integrations become available
npm run dev                     # http://localhost:3000
```

Quality gates (run before every commit / at the end of every phase):

```bash
npm run lint        # ESLint (flat config, next/core-web-vitals + typescript)
npm run typecheck   # tsc --noEmit (strict)
npm test            # Vitest unit + component tests
npm run build       # production build (also validates Cache Components rules)
npm run test:e2e    # Playwright against a production build (starts the server itself)
npm run format      # Prettier (with Tailwind class sorting)
```

With no Supabase variables set, the marketing site runs fully; account features report that authentication is not
configured, and `/dashboard`, `/onboarding` and `/admin` redirect to `/login`.

### Database workflow (no Docker needed)

```bash
npm run db:start     # disposable PostgreSQL cluster in .tmp/test-db on port 54329 (scripts/test-db.sh)
npm run test:db      # builds a fresh database (Supabase shim + migrations + seed) and runs the RLS/constraint suite
npm run db:types     # regenerates src/types/database.ts from the migrations
npm run db:stop      # stop the cluster  (scripts/test-db.sh reset deletes its data)
```

The shim in `tests/db/supabase-shim.sql` recreates only the Supabase objects our migrations use (roles, `auth.users`,
`auth.uid()`, storage tables). It is **test-only** and must never be run against a Supabase project. The database helpers refuse
to drop any database that is not local and named `everafter_*`.

With Docker installed, `npx supabase start` runs the full local stack instead (migrations and `supabase/seed.sql` apply
automatically; local auth settings live in `supabase/config.jsonc`).

### Demo accounts (local/dev databases only)

`rahul.demo@example.com`, `priya.demo@example.com`, `aisha.demo@example.com`, `admin.demo@example.com` — password
`EverAfterDemo1`. Created by `supabase/seed.sql`; never seed production.

## 3. Environment variables

See `.env.example` for the full list with comments. Summary:

| Variable                                                                                                        | Required              | Scope                               | Notes                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`                                                                                           | Prod                  | Public                              | Canonical URLs, sitemap, share links                                                                                            |
| `NEXT_PUBLIC_SUPABASE_URL`                                                                                      | Phase 2+              | Public                              |                                                                                                                                 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                                                                          | Phase 2+              | Public                              | Supabase's current name for the anon key (`sb_publishable_…`). Legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is accepted as a fallback |
| `SUPABASE_SECRET_KEY`                                                                                           | Phase 2+              | **Server**                          | Current name for the service-role key (`sb_secret_…`). Legacy `SUPABASE_SERVICE_ROLE_KEY` accepted. Also enables rate limits    |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`                                                                               | Optional              | Public                              | `true` shows "Continue with Google" — only after step 4b below                                                                  |
| `RESEND_API_KEY`, `EMAIL_FROM`                                                                                  | Phase 7               | Server                              | Verified sending domain required                                                                                                |
| `PAYMENT_PROVIDER`                                                                                              | —                     | Server                              | `razorpay` \| `test`                                                                                                            |
| `PAYMENTS_ENABLED`                                                                                              | —                     | Server                              | Default `false`                                                                                                                 |
| `PAYMENTS_LIVE_APPROVED`                                                                                        | —                     | Server                              | Must be `true` to use `rzp_live_` keys                                                                                          |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`                                             | When payments enabled | Server (key id is sent to checkout) |                                                                                                                                 |
| `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`                                                           | Phase 8               | Public                              |                                                                                                                                 |
| `SENTRY_DSN`                                                                                                    | Phase 8               | Server                              |                                                                                                                                 |
| `NEXT_PUBLIC_SUPPORT_EMAIL`                                                                                     | Before launch         | Public                              | Shown on Contact/legal pages only when set                                                                                      |
| `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_FACEBOOK_URL`, `NEXT_PUBLIC_PINTEREST_URL`, `NEXT_PUBLIC_YOUTUBE_URL` | Optional              | Public                              | Footer social links render only when set                                                                                        |

The server validates these at startup (`src/instrumentation.ts`) and prints which integrations are active.

**Build-time values:** `NEXT_PUBLIC_*` variables are inlined at build time, and `next.config.ts` reads
`NEXT_PUBLIC_SUPABASE_URL` during the build to allow that project's `wedding-media` bucket in the image optimiser. Set them in
the build environment, not only at runtime, or uploaded photos will not render.

**Request size:** photo uploads go through a Server Action limited to 4.4 MB (`experimental.serverActions.bodySizeLimit`);
the browser resizes photos first and the server accepts files up to 4 MiB. This stays under Vercel's 4.5 MB function request
limit — keep it below your platform's limit if self-hosting behind a proxy.

## 4. Supabase (hosted project setup)

1. **Create projects** `everafter-dev`, `everafter-staging`, `everafter-prod`. Region: Mumbai (`ap-south-1`) for latency and
   data residency — confirm with legal.
2. **Keys:** Project Settings → API keys. Put the URL and publishable key in `NEXT_PUBLIC_SUPABASE_URL` /
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, the secret key in `SUPABASE_SECRET_KEY` (server only).
3. **Apply migrations:** `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase db push`.
   Do **not** push `supabase/seed.sql` to staging or production; for the dev project only, run it once in the SQL editor if
   demo data is wanted.
4. **Auth → URL configuration:** Site URL = `NEXT_PUBLIC_APP_URL`; redirect URLs = `<site>/auth/confirm` and `<site>/auth/callback`.

   4b. **Google sign-in (optional):** create an OAuth client in Google Cloud (authorised redirect URI:
   `https://<project-ref>.supabase.co/auth/v1/callback`), enable the Google provider in Supabase Auth with its client id and
   secret, then set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` and redeploy.

5. **Auth → Providers → Email:** confirm email ON (or OFF for instant sign-up — see `MANUAL_SETUP.md` §1), secure password change ON, minimum length 8 with letters + digits, and
   **leaked password protection ON** (mirrors `supabase/config.jsonc`).
6. **Auth → Email templates** (recommended, so links work on any device): change the action links to
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
   - Change email: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change`

   The default templates also work (PKCE `?code=`), but only when the link is opened in the same browser.

7. **SMTP:** configure custom SMTP via Resend (Phase 7); Supabase's built-in sender is heavily rate-limited.
8. **Verify RLS on the hosted project:** run the checks in `tests/db` against the dev project (Phase 2 follow-up) and review
   Supabase's Security Advisor.
9. **Types:** `npx supabase gen types typescript --linked --schema public > src/types/database.ts` (or `npm run db:types`
   locally — both generate from the same migrations).
10. **Admins:** insert rows into `public.admin_users` with the SQL editor; there is deliberately no UI path to self-grant.
11. **Scheduled clean-up (Phase 6):** run `expire_stale_records()` every 5 minutes with pg_cron or a Vercel Cron route.

## 5. Vercel (target process)

1. Import the repository; framework preset **Next.js**; Node.js 24.
2. Set environment variables per environment (Preview uses the staging Supabase project and Razorpay **test** keys).
3. `PAYMENTS_ENABLED=false` in every environment until the live-activation checklist in `PAYMENT_FLOW.md` is signed off.
4. Configure the Razorpay webhook URL: `https://<domain>/api/webhooks/razorpay`.
5. Add the production domain; set `NEXT_PUBLIC_APP_URL` to it.
6. Post-deploy smoke test: homepage; register → confirm → onboarding with a photo upload → publish → open `/w/<slug>` signed
   out → unpublish (page disappears); later phases add test-mode contribution, reservation and admin login.

## 6. Rollback

Vercel instant rollback for the app. Database migrations are forward-only; every migration that changes data must ship with a
documented reverse migration or be backwards compatible with the previous app version.
