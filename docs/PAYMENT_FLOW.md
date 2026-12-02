# EverAfter — Payment Flow

> **Status: Design (Phase 5).** No payment code exists yet and **live payments are disabled**
> (`PAYMENTS_ENABLED=false`). Provider behaviour described below must be re-verified against current
> Razorpay documentation during Phase 5 and confirmed with Razorpay before activation.

## 1. Non-negotiables

1. Money is integer **paise** end to end (`bigint` in Postgres, `number` in TypeScript — safe far beyond any wedding amount).
2. A contribution counts toward funding **only** when its payment is verified server-side (signature) **and**
   confirmed by a provider webhook (or by server-side reconciliation against the provider API).
3. Browser redirects never decide outcomes. Success/failed/pending pages read status from the database.
4. Webhooks are idempotent: each provider event ID is stored once (`payment_events.provider_event_id` unique).
5. Original payment amounts are never overwritten; refunds are a separate ledger.
6. Test/simulated transactions are flagged `is_test = true` and visibly labelled everywhere they appear.
7. Live collection requires an approved settlement structure (see §7). Until then `PAYMENTS_ENABLED=false`.

## 2. Code structure (Phase 5)

```text
src/lib/payments/
├── payment-provider.ts    interface PaymentProvider { createOrder, verifyCheckoutSignature, verifyWebhook, parseWebhookEvent, fetchPayment, refund }
├── razorpay-provider.ts   Razorpay REST (Orders, Payments, Refunds, Route transfers) — no SDK lock-in required
├── test-provider.ts       Simulated provider for local development; refuses to load in production
├── payment-service.ts     Orchestrates DB functions + provider; the ONLY module the app imports
├── payment-validation.ts  Zod schemas, amount limits, state-transition table
└── webhook-handler.ts     Raw-body verification → apply_payment_event()
src/app/api/webhooks/razorpay/route.ts   POST only, reads raw body, never cached
```

## 3. Lifecycle

| #   | Step                            | Where                           | Notes                                                                         |
| --- | ------------------------------- | ------------------------------- | ----------------------------------------------------------------------------- |
| 1   | Guest submits amount + details  | Server Action                   | Zod validation, rate limit, honeypot                                          |
| 2   | Validate wedding + item         | `create_pending_contribution()` | Published, public, not suspended; item active, public, accepts contributions  |
| 3   | Compute permitted amount        | same function                   | Within wedding min/max; overfunding check under row lock                      |
| 4   | Create `pending` contribution   | same function                   | `expires_at = now() + 30 min` for abandoned checkouts                         |
| 5   | Create provider order           | `payment-service`               | `amount` in paise, `receipt = contribution.id`, notes carry IDs only (no PII) |
| 6   | Return safe checkout data       | Server Action                   | order id, amount, public key id, prefill name/email — **never** secrets       |
| 7   | Guest pays in provider checkout | Browser                         |                                                                               |
| 8   | Verify checkout signature       | `POST /api/payments/verify`     | HMAC-SHA256(`order_id                                                         | payment_id`, key secret), constant-time compare → payment `authorized`/`captured` _pending webhook_ |
| 9   | Webhook confirms                | `POST /api/webhooks/razorpay`   | Verify `X-Razorpay-Signature` over raw body with webhook secret               |
| 10  | Update records                  | `apply_payment_event()`         | Idempotent; legal transitions only; history row per change                    |
| 11  | Update totals                   | Derived                         | Funding = Σ paid − Σ processed refunds; `revalidateTag('wedding:<id>')`       |
| 12  | Notify                          | `after()` → NotificationService | Guest receipt + couple notification; failures logged, never roll back         |

If the webhook is delayed, the pending page polls `GET /api/contributions/[id]/status`; a scheduled reconciliation job
queries the provider for payments stuck in `pending`/`authorized`.

## 4. State machines

**Contribution**

```text
pending ──► paid ──► partially_refunded ──► refunded
   │          ▲              │
   │          │              └──────────────► refunded
   ├──► failed ┘  (late capture after a failed attempt is accepted — a real capture is never discarded)
   └──► expired ─► paid (late capture: accepted, flagged for review if it overfunds)
```

**Payment:** `created → authorized → captured → (partially_refunded) → refunded`, or `created/authorized → failed`.
Any transition not in the table in `payment-validation.ts` is rejected and logged.

## 5. Overfunding

- `allow_overfunding = false` (default): `create_pending_contribution()` rejects amounts where
  `paid + live pending + requested > target`. It returns the remaining amount so the UI can offer it.
- A capture that arrives after its pending row expired is still recorded (money has moved). If it overfunds, the
  contribution is flagged for the couple/admin. Automatic refund of the excess is a **business decision** (open question).

## 6. Refunds

- Initiated by admin (Phase 7) or received via `refund.*` webhooks.
- Each refund is a `refunds` row; `payments.amount` is untouched; `contributions.refunded_amount` and status are recomputed.
- Funding totals subtract processed refunds immediately.
- Couple and guest are notified.

## 7. Settlement model — investigation and live activation checklist

A standard merchant account collects money **for EverAfter**, not for couples. Passing guest money to couples requires
a provider-approved marketplace structure. The candidate is **Razorpay Route** (linked accounts per couple with KYC,
transfers from captured payments). Points to confirm with Razorpay and legal/finance before any live payment:

- [ ] Platform eligibility for Route (or alternative) for a wedding-gifting use case
- [ ] Couple onboarding: linked-account creation, KYC documents, bank verification, who owns KYC failures
- [ ] Collection permissions and payment methods (UPI, cards, netbanking) for this business category
- [ ] Settlement model: transfer timing, holds, who bears gateway fees, platform fee disclosure to guests
- [ ] Refund and chargeback responsibility (platform vs couple), transfer reversals, negative balances
- [ ] Regulatory: RBI payment aggregator rules, GST on platform fees, tax treatment of gifts, record retention
- [ ] Terms of service and privacy policy reviewed by counsel (current site versions are drafts)
- [ ] Webhook endpoint registered with secret; events: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`, transfer events
- [ ] End-to-end run in Razorpay **test mode** with documented results
- [ ] Sign-off recorded; then set `PAYMENTS_ENABLED=true` and `PAYMENTS_LIVE_APPROVED=true` with live keys

## 8. Configuration

| Variable                  | Purpose                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PAYMENT_PROVIDER`        | `razorpay` (default) or `test`                                                                                                                          |
| `PAYMENTS_ENABLED`        | Master switch for real provider calls. `false` → contribution UI explains that contributions are not yet open (or uses the test adapter in development) |
| `PAYMENTS_LIVE_APPROVED`  | Extra guard: live (`rzp_live_…`) keys are refused unless this is `true`                                                                                 |
| `RAZORPAY_KEY_ID`         | Public key id (sent to checkout)                                                                                                                        |
| `RAZORPAY_KEY_SECRET`     | Server only — order creation, signature verification                                                                                                    |
| `RAZORPAY_WEBHOOK_SECRET` | Server only — webhook HMAC                                                                                                                              |

Startup validation (`src/config/env.ts`, built in Phase 0) enforces: provider secrets present when enabled; the test adapter
cannot be combined with `PAYMENTS_ENABLED=true`; live keys only with explicit approval. The test adapter itself will refuse to
initialise in production (Phase 5).

## 9. Test adapter

- `PAYMENT_PROVIDER=test`, development only (refuses to initialise when `NODE_ENV=production`).
- Creates orders with `test_` IDs, lets the developer choose success / failure / pending, and emits the same internal
  events as a webhook so the whole pipeline (idempotency, totals, notifications) is exercised.
- Every row it touches has `is_test = true`; dashboards show a **Test transaction** badge; admin totals exclude test rows.
