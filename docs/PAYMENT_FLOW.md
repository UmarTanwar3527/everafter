# EverAfter — Payment Flow

> **Status: Built (Phase 5), tested locally** — database functions on PostgreSQL (`tests/db/guest-payments.test.ts`),
> provider/service/webhook logic with unit tests, the full flow with the simulator. **Not yet run against Razorpay test
> mode** (no keys). Live payments stay disabled until §7 is complete (`PAYMENTS_ENABLED`, `PAYMENTS_LIVE_APPROVED`).
> Razorpay request/response formats follow its public API documentation; confirm them in test mode before activation.

## 1. Non-negotiables

1. Money is integer **paise** end to end (`bigint` in Postgres, `number` in TypeScript — safe far beyond any wedding amount).
2. A contribution counts toward funding **only** when its payment is verified server-side (signature) **and**
   confirmed by a provider webhook (or by server-side reconciliation against the provider API).
3. Browser redirects never decide outcomes. Success/failed/pending pages read status from the database.
4. Webhooks are idempotent: each provider event ID is stored once (`payment_events.provider_event_id` unique).
5. Original payment amounts are never overwritten; refunds are a separate ledger.
6. Test/simulated transactions are flagged `is_test = true` and visibly labelled everywhere they appear.
7. Live collection requires an approved settlement structure (see §7). Until then `PAYMENTS_ENABLED=false`.

## 2. Code structure (built)

```text
src/lib/payments/
├── payment-provider.ts    PaymentProvider { createOrder, verifyCheckoutSignature, verifyWebhookSignature, parseWebhookEvent,
│                          fetchPayment, fetchOrderPayments, refund } + normalised ProviderEvent
├── razorpay-provider.ts   Razorpay REST (Orders, Payments, Refunds) with zod-validated responses, 10 s timeouts
├── test-provider.ts       Simulator for local development; throws if constructed in production
├── config.ts              Payment mode (disabled / simulated / test / live) and provider selection from validated env
├── payment-service.ts     The ONLY module the app imports: startCheckout, resumeCheckout, verifyCheckout,
│                          applyProviderEvent, reconcileOrder, refreshCheckoutStatus, reconcileStuckPayments,
│                          refundContribution, simulatePayment, reprocessStoredEvent → returns "effects"
├── payment-validation.ts  Zod schemas (checkout result, Razorpay entities), state machine mirror, payload redaction
└── webhook-handler.ts     Raw-body verification → durable idempotent receipt → apply → finish
src/features/contributions/  schemas, service (shared by Server Actions and JSON API), actions, effects
                             (cache refresh, notifications, analytics after the response)
src/app/api/webhooks/razorpay/route.ts   POST only, raw body (≤ 256 KB), never cached
supabase/migrations/20261203110000_payments.sql   create_pending_contribution, attach_payment_order,
                             record_payment_update, record_refund, record_payment_event, finish_payment_event,
                             get_contribution_receipt, get_contribution_status, get_payments_to_reconcile
```

## 3. Lifecycle

| #   | Step                            | Where                                                | Notes                                                                                                                                                                                              |
| --- | ------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Guest submits amount + details  | Server Action                                        | Zod validation, rate limit, honeypot                                                                                                                                                               |
| 2   | Validate wedding + item         | `create_pending_contribution()`                      | Published, public, not suspended; item active, public, accepts contributions                                                                                                                       |
| 3   | Compute permitted amount        | same function                                        | Within wedding min/max; overfunding check under row lock                                                                                                                                           |
| 4   | Create `pending` contribution   | same function                                        | `expires_at = now() + 30 min` for abandoned checkouts                                                                                                                                              |
| 5   | Create provider order           | `payment-service`                                    | `amount` in paise, `receipt = contribution.id`, notes carry IDs only (no PII)                                                                                                                      |
| 6   | Return safe checkout data       | Server Action                                        | order id, amount, public key id, prefill name/email — **never** secrets                                                                                                                            |
| 7   | Guest pays in provider checkout | Browser                                              |                                                                                                                                                                                                    |
| 8   | Verify checkout signature       | `verifyCheckoutAction` / `POST /api/payments/verify` | HMAC-SHA256(`order_id\|payment_id`, key secret), constant-time compare, **then** `GET /v1/payments/:id` confirms status, order and amount before `record_payment_update(source = checkout_verify)` |
| 9   | Webhook confirms                | `POST /api/webhooks/razorpay`                        | Verify `X-Razorpay-Signature` over raw body with webhook secret                                                                                                                                    |
| 10  | Update records                  | `apply_payment_event()`                              | Idempotent; legal transitions only; history row per change                                                                                                                                         |
| 11  | Update totals                   | Derived                                              | Funding = Σ paid − Σ processed refunds; `revalidateTag('wedding:<id>')`                                                                                                                            |
| 12  | Notify                          | `after()` → NotificationService                      | Guest receipt + couple notification; failures logged, never roll back                                                                                                                              |

If the webhook is delayed, the pending page polls `checkContributionStatusAction` (id + receipt token), which asks
Razorpay for the order's payments after 20 seconds (on-demand reconciliation). The daily maintenance job reconciles any
order still `created`/`authorized` after 10 minutes (`get_payments_to_reconcile`). `GET /api/contributions/[id]/status`
returns `{ status, isTest }` only, for API clients.

**Receipts.** Contribution ids are chosen by the server; the guest's receipt token is `HMAC-SHA256(APP_SECRET, "contribution:" + id)`
(base64url). Only its SHA-256 is stored (`contributions.access_token_hash`), and `get_contribution_receipt` requires it.
Receipt emails can therefore link back to `/checkout/success?contribution=…&token=…`.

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

- Initiated by an administrator (Admin → Payments → payment → Refund: amount + reason, audited) through
  `POST /v1/payments/:id/refund`, or received via `refund.created` / `refund.processed` / `refund.failed` webhooks
  (idempotent on the provider refund id).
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
- [ ] Settlement model: transfer timing and holds. Gateway fees are covered by the guest convenience fee
      (`GUEST_FEE_PERCENT`, default 2.5%, shown to guests before they pay; see "Guest convenience fee" below)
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

## 9. Test adapter (simulator)

- `PAYMENT_PROVIDER=test`, `PAYMENTS_ENABLED=false`, development only (refuses to initialise when `NODE_ENV=production`;
  `next start` builds therefore never offer it).
- Creates orders with `test_order_…` ids; `/checkout/simulate` lets the developer choose success / failure / leave pending,
  recorded as a `payment_events` row and applied through the same `applyProviderEvent` path as a webhook (idempotency,
  totals, notifications, analytics).
- Every row it touches has `is_test = true`; dashboards show a **Test transaction** badge; admin totals exclude test rows.

## 10. Razorpay dashboard settings required

- **Payment capture: automatic.** EverAfter does not call the capture API; authorised-but-uncaptured payments are shown
  as pending and reconciled.
- Webhook URL `https://<domain>/api/webhooks/razorpay` with secret `RAZORPAY_WEBHOOK_SECRET`; events
  `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`.
- The webhook endpoint answers `400` for bad signatures, `200` for duplicates and permanently unprocessable events
  (recorded as `failed` for admin review), `500` only for transient failures (Razorpay retries).

## Guest convenience fee

Guests pay a convenience fee on top of their gift (`GUEST_FEE_PERCENT`, 0–10, default **2.5%**, rounded up to
the next whole rupee). The couple receives the full gift.

| Record                     | Holds                                                                         |
| -------------------------- | ----------------------------------------------------------------------------- |
| `contributions.amount`     | The gift. It counts towards targets and is what couples see                   |
| `contributions.fee_amount` | The guest's fee (immutable, hidden from couples)                              |
| `payments.amount`          | What the guest is charged: gift + fee. Provider amounts must match it exactly |

- The **server** computes the fee (`src/features/contributions/fees.ts`); the browser only displays it. The database
  bounds it (0 ≤ fee ≤ gift) and keeps it immutable.
- Guests see the fee **before paying**: on the amount step, the review step and the Pay button. It also appears on
  the receipt page and the receipt email. India's dark-pattern guidelines (CCPA, 2023) prohibit "drip pricing",
  so keep it visible up front.
- **Refunds** are applied to the gift first, then the fee. `contributions.refunded_amount` never exceeds the gift,
  so funding totals stay correct. A full refund of gift + fee is allowed.
- **Admin → Overview → "Guest fees collected"** sums fees on verified, non-test contributions. These are gross
  figures, before Razorpay's charges.
- **Sizing:** Razorpay's standard rate is 2% + 18% GST on that fee (≈2.36%), charged on the whole payment, so
  covering it needs ≈2.42% of the gift. International cards and EMI (3% + GST) need ≈3.67%. Check your own
  account's rates in the Razorpay Dashboard. Fee income is likely taxable and may attract GST; confirm with your CA.
