# EverAfter — Deployment

> Local setup reflects the current code (Phase 1). Supabase and Vercel sections describe the target process and will be
> verified step by step when those phases are implemented.

## 1. Prerequisites

| Tool                  | Version used in development                                                               |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Node.js               | 24 LTS (24.16)                                                                            |
| npm                   | 11                                                                                        |
| Supabase CLI + Docker | Required for local Supabase (Phase 2) — _not yet installed on the dev machine_            |
| Playwright browsers   | `npx playwright install chromium` (or use installed Chrome — the config falls back to it) |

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

With no Supabase variables set, the marketing site runs fully; account features report that authentication is not configured.

## 3. Environment variables

See `.env.example` for the full list with comments. Summary:

| Variable                                                                                                        | Required              | Scope                               | Notes                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`                                                                                           | Prod                  | Public                              | Canonical URLs, sitemap, share links                                                                                            |
| `NEXT_PUBLIC_SUPABASE_URL`                                                                                      | Phase 2+              | Public                              |                                                                                                                                 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                                                                          | Phase 2+              | Public                              | Supabase's current name for the anon key (`sb_publishable_…`). Legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is accepted as a fallback |
| `SUPABASE_SECRET_KEY`                                                                                           | Phase 2+              | **Server**                          | Current name for the service-role key (`sb_secret_…`). Legacy `SUPABASE_SERVICE_ROLE_KEY` accepted                              |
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

## 4. Supabase (target process — Phase 2)

1. Create projects: `everafter-dev`, `everafter-staging`, `everafter-prod` (region: Mumbai `ap-south-1` for data residency and latency — confirm with legal).
2. `supabase link --project-ref <ref>` then `supabase db push` to apply `supabase/migrations/`.
3. Auth settings: site URL = `NEXT_PUBLIC_APP_URL`; redirect URLs for `/auth/callback`; email confirmations on; leaked-password protection on; custom SMTP via Resend.
4. Storage: bucket `wedding-media` created by migration with policies.
5. Seed data (`supabase/seed.sql`) is **development only** — never run against production.
6. Generate types: `supabase gen types typescript --linked > src/types/database.ts`.
7. Schedule `expire_stale_records()` (pg_cron, every 5 minutes) or a Vercel Cron hitting a protected route.

## 5. Vercel (target process)

1. Import the repository; framework preset **Next.js**; Node.js 24.
2. Set environment variables per environment (Preview uses the staging Supabase project and Razorpay **test** keys).
3. `PAYMENTS_ENABLED=false` in every environment until the live-activation checklist in `PAYMENT_FLOW.md` is signed off.
4. Configure the Razorpay webhook URL: `https://<domain>/api/webhooks/razorpay`.
5. Add the production domain; set `NEXT_PUBLIC_APP_URL` to it.
6. Post-deploy smoke test: homepage, a published test wedding, test-mode contribution, reservation, admin login.

## 6. Rollback

Vercel instant rollback for the app. Database migrations are forward-only; every migration that changes data must ship with a
documented reverse migration or be backwards compatible with the previous app version.
