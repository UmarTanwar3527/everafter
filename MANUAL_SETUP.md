# EverAfter — What You Need to Do Manually

Everything in the code is built. What's left needs **your accounts, keys, approvals and decisions**,
which can't be done from code. Work through the steps in order: each step lists what to do, where, and
how to check it worked.

> Time needed: about half a day for steps 1–8 (test mode). Step 9 (live payments) depends on Razorpay's
> review and legal/finance sign-off, which can take days to weeks. **Start step 9's paperwork today.**

Legend: 🔴 required before launch · 🟡 strongly recommended · ⚪ optional

---

## 0. Before you start — decisions only you can make 🔴

Read and confirm (or change) these product decisions. They are already built as described.

| #   | Decision (current behaviour)                                                                                                                                                                                                                                                                                                             | Where to change it                                                                                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1   | Guest contribution limits: **₹101 minimum, ₹5,00,000 maximum** per contribution (couples can narrow them)                                                                                                                                                                                                                                | `src/config/contributions.ts` + `min/max_contribution` defaults in DB                                 |
| 2   | **Guests pay a 2.5% convenience fee** on top of their gift (rounded up to the rupee), shown on the amount and review steps, the receipt and the email. The couple gets the full gift. 2.5% covers Razorpay's standard 2% + 18% GST (≈2.36%, which needs ≈2.42%). International cards (3% + GST) cost more, so raise the fee for a margin | Vercel env var `GUEST_FEE_PERCENT` (0–10, then Redeploy). Admin overview shows "Guest fees collected" |
| 3   | "Anonymous" hides the guest's name from **other guests only**; the couple still sees it (the form says so)                                                                                                                                                                                                                               | —                                                                                                     |
| 4   | A payment that arrives after its 30-minute checkout window and takes a dream over target is **kept and flagged** for admin review (not auto-refunded)                                                                                                                                                                                    | Admin → Payments → filter "flagged"; refund manually if your policy says so                           |
| 5   | Gifts are held for **7 days** after reservation; guests can extend by 7 days up to **30 days** total                                                                                                                                                                                                                                     | `RESERVATION_HOLD_DAYS` in `src/features/reservations/schemas.ts`                                     |
| 6   | Wedding pages are **hidden from Google** unless the couple ticks "Allow search engines"                                                                                                                                                                                                                                                  | —                                                                                                     |

---

## 1. Supabase (database, login, photo storage) 🔴

1. Create an account at <https://supabase.com> → **New project**. Use region **Mumbai (ap-south-1)**.
   Create two projects: `everafter-staging` (testing) and `everafter-prod` (real customers).
2. In each project: **Project Settings → API Keys**. Copy:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key (`sb_publishable_…`) → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Secret key (`sb_secret_…`) → `SUPABASE_SECRET_KEY` (**never share this or put it in a `NEXT_PUBLIC_` variable**)
3. Apply the database (from the project folder on your computer):
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```
   This creates all tables, security rules and functions (16 migrations). **Do not** run `supabase/seed.sql`
   on staging or production — it contains demo accounts with a public password.
4. **Authentication → URL Configuration**: Site URL = your domain (e.g. `https://everafter.in`).
   Redirect URLs: `https://everafter.in/auth/confirm` and `https://everafter.in/auth/callback`
   (add the same for your staging URL).
5. **Authentication → Sign In / Providers → Email**: **Confirm email OFF** if new users should start
   immediately after signing up (they're signed in and go straight to their dashboard), or **ON** if they
   must confirm their email first. The app supports both. Also: Secure password change **ON**,
   minimum password length **8**, password requirements **letters and digits**, **Leaked password protection ON**.
6. **Authentication → Email Templates**: for each of _Confirm signup_, _Reset password_, _Change email address_,
   _Magic link_, paste the HTML from `supabase/templates/` (`confirmation.html`, `recovery.html`,
   `email_change.html`, `magic_link.html`). Subjects are in `supabase/config.jsonc`.
7. **Authentication → SMTP**: turn on custom SMTP using Resend (step 3 below):
   host `smtp.resend.com`, port `465`, user `resend`, password = your Resend API key,
   sender = the same address as `EMAIL_FROM`. (Supabase's built-in sender only allows a few emails per hour.)
8. **Make yourself an admin** — SQL Editor:
   ```sql
   insert into public.admin_users (user_id, role)
   select id, 'admin' from auth.users where email = 'you@yourdomain.com';
   ```
   (Register on the site first. Use role `support` for staff who should review reports but not suspend or refund.)
9. **Database → Advisors → Security Advisor**: run it and fix anything marked critical (there should be none).

✅ **Check:** register on the site, confirm the email, finish onboarding with a photo, publish, open the page
signed out in a private window.

## 2. Server secrets 🔴

Generate two random values on your computer and keep them in your password manager:

```bash
openssl rand -base64 48   # → APP_SECRET   (signs guests' receipt and reservation links)
openssl rand -hex 32      # → CRON_SECRET  (protects the scheduled maintenance job)
```

⚠️ Never change `APP_SECRET` after launch: links already emailed to guests would stop working.

## 3. Resend (all emails) 🔴

1. Sign up at <https://resend.com>. **Domains → Add domain** → your domain (e.g. `everafter.in`).
2. Add the DNS records Resend shows (SPF, DKIM, and the recommended DMARC) at your domain registrar.
   Wait until the domain shows **Verified**.
3. **API Keys → Create** (sending access) → `RESEND_API_KEY`.
4. Set `EMAIL_FROM`, e.g. `EverAfter <hello@everafter.in>`.
5. Set `NEXT_PUBLIC_SUPPORT_EMAIL` to a real inbox you check (guests reply to emails there).

✅ **Check:** register a new account → you receive the branded confirmation email and, after confirming,
a "Welcome to EverAfter" email. Admin → Payments → "Failed emails" stays empty.

## 4. Razorpay — test mode first 🔴

1. Create a Razorpay account at <https://dashboard.razorpay.com>. Switch to **Test Mode** (top toggle).
2. **Account & Settings → API Keys → Generate Test Key** → `RAZORPAY_KEY_ID` (`rzp_test_…`) and `RAZORPAY_KEY_SECRET`.
3. **Account & Settings → Payment Capture**: set to **Automatic capture** (immediately). EverAfter expects
   payments to be captured automatically.
4. **Account & Settings → Webhooks → Add New Webhook**:
   - URL: `https://<your-domain>/api/webhooks/razorpay`
   - Secret: a new random value → `RAZORPAY_WEBHOOK_SECRET`
   - Active events: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`,
     `refund.created`, `refund.processed`, `refund.failed`
5. Set `PAYMENT_PROVIDER=razorpay`, `PAYMENTS_ENABLED=true`, `PAYMENTS_LIVE_APPROVED=false`.

✅ **Check (on staging):** open a published wedding page signed out → Contribute → pay with a Razorpay
**test** card/UPI (the page shows a "Test mode" banner). You should see "Your gift is now part of their story",
the dream's progress bar moves, the guest gets a receipt email, the couple gets an email + dashboard
notification, and Admin → Payments shows the payment as _captured_ with status history from
`checkout_verify` and `webhook`. Also try: a failed payment, closing the payment window, a partial refund
from Admin → Payments → (payment) → Refund. Open the browser console during checkout: if you see a
"Content Security Policy" error mentioning a Razorpay address, tell your developer (see §11).

## 5. Vercel (hosting) 🔴

1. Import the GitHub repository at <https://vercel.com/new>. Framework: Next.js. Node.js **24**.
2. **Settings → Environment Variables** — add for _Production_ (and _Preview_ with staging values):

   | Variable                                                                                                                              | Value                                                        |
   | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
   | `NEXT_PUBLIC_APP_URL`                                                                                                                 | `https://everafter.in` (your real domain, no trailing slash) |
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`                                             | step 1                                                       |
   | `APP_SECRET`, `CRON_SECRET`                                                                                                           | step 2                                                       |
   | `RESEND_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_SUPPORT_EMAIL`                                                                           | step 3                                                       |
   | `PAYMENT_PROVIDER`, `PAYMENTS_ENABLED`, `PAYMENTS_LIVE_APPROVED`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | step 4                                                       |
   | `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`                                                                                                | step 6 (optional)                                            |
   | `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`                                                                                 | step 7 (optional)                                            |

   `NEXT_PUBLIC_*` values are baked in at build time: **redeploy after changing them**.

3. **Settings → Domains**: add your domain and follow the DNS instructions.
4. **Cron**: `vercel.json` runs `/api/cron/maintenance` once a day (allowed on the free Hobby plan). It expires
   abandoned checkouts and gift holds, reconciles missed payments, sends gift-hold reminders and payment-failure
   emails, retries failed emails and deletes abandoned photo uploads. On the **Pro** plan, change the schedule in
   `vercel.json` to `0 * * * *` (hourly) for faster reminders and reconciliation.

✅ **Check:** the deploy succeeds (the server refuses to start with a clear message if a required variable is
missing or invalid — read the build/runtime logs). Visit `https://<domain>/api/cron/maintenance` → `401` (good:
it's protected). In Vercel → Cron Jobs → "Run" → returns `{"ok":true,...}`.

## 6. Sentry (error alerts) 🟡

1. <https://sentry.io> → new project → platform **Next.js** → copy the DSN.
2. Set `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` to it. Redeploy.
3. Create an alert rule: email me on every new issue.

## 7. PostHog (product analytics) ⚪

1. <https://posthog.com> (choose the **EU** region if you prefer) → project API key.
2. Set `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` (`https://eu.i.posthog.com` or `https://us.i.posthog.com`).
   Events are sent from the server, without cookies, emails, names or exact amounts.

## 8. Google sign-in ⚪

Follow `docs/DEPLOYMENT.md` §4b, then set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` and redeploy.

## 9. Live payments — business and legal approval 🔴 (start now)

Guests' money is paid **to EverAfter's Razorpay account**. Passing it on to couples needs an approved
marketplace setup. **Do not switch to live keys until every box is ticked** (details in `docs/PAYMENT_FLOW.md` §7):

- [ ] Ask Razorpay whether a wedding-gifting platform is eligible for **Razorpay Route** (linked accounts for
      each couple), and which business category/MCC to use.
- [ ] Agree how couples get paid: KYC for each couple, bank verification, settlement timing, who pays fees.
      (Automated payouts to couples via Route are **not built yet** — until then, settlements to couples would be
      manual. Decide this with your accountant.)
- [ ] Refund and chargeback responsibility (you vs the couple).
- [ ] Chartered accountant / lawyer review: RBI payment-aggregator rules, GST on any fees, tax treatment of gifts,
      the Digital Personal Data Protection Act 2023.
- [ ] Lawyer-reviewed **Privacy Policy** and **Terms** (the current pages are marked _Draft_:
      `src/app/(marketing)/privacy` and `terms`).
- [ ] Complete Razorpay's activation (KYC, website review — your Terms, Privacy, Refund policy and Contact
      pages must be live), then generate **Live** keys.
- [ ] Set `RAZORPAY_KEY_ID=rzp_live_…`, `RAZORPAY_KEY_SECRET`, a **new** live webhook (same URL and events,
      in Live mode) with its secret, and **`PAYMENTS_LIVE_APPROVED=true`**. Redeploy.
- [ ] Make one real ₹101 contribution yourself, then refund it from the admin area.

## 10. Content and brand before launch 🟡

- [ ] Replace interim stock photos with licensed brand photography (`docs/ASSET_CREDITS.md`).
- [ ] Add social links (`NEXT_PUBLIC_INSTAGRAM_URL` etc.) if you have them.
- [ ] Review the FAQ (`src/content/faq.ts`) and homepage copy for anything you want to change.

## 11. Final launch-day checklist 🔴

Run through this on **production** with a test wedding, then unpublish it:

- [ ] Register → confirmation email arrives → confirm → welcome email arrives.
- [ ] Onboarding with couple photo and cover photo → add 1 dream and 1 gift → publish → "page is live" email.
- [ ] Open the page signed out on a phone. Share to WhatsApp — the preview card shows the couple's names.
- [ ] Contribute (test mode on staging / ₹101 live in production) → success page, receipt email, progress updates,
      couple notification. Try anonymous and a message; check privacy settings change what guests see.
- [ ] Reserve the gift → reservation email with link → mark as bought → couple email.
- [ ] Dashboard → People: invite a second email as **Partner** → invitation email arrives → open the link signed out →
      create that account → accept → the dashboard opens the same wedding. Try the link from a third account: it's refused.
      As the owner, remove the partner; invite again and cancel the invitation (the link stops working).
- [ ] Report the page (footer "Report this page") → appears in Admin → Reports → record a decision.
- [ ] Admin: suspend and restore the test wedding (guest page disappears and returns).
- [ ] Browser console: no red errors on the wedding page, contribution page and checkout.
- [ ] Vercel → Cron Jobs: last run succeeded. Sentry: no new errors.

---

### Want me to verify more locally?

I couldn't run the complete product end to end on this machine because there is no Supabase project and the
safety check blocked downloading a local API server (PostgREST). Everything else is tested — see
`docs/QA_REPORT.md`. If you add the Supabase **staging** keys to `.env.local` (and a Razorpay test key), I can run
the full browser journeys against staging for you.
