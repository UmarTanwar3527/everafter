import "server-only"

import { randomUUID } from "node:crypto"

import { guestFee } from "@/features/contributions/fees"
import type { StartContributionInput } from "@/features/contributions/schemas"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { formatINR, type Paise } from "@/lib/money"
import { getGuestFeeBps, getPaymentProvider, getWebhookProvider } from "@/lib/payments/config"
import {
  PaymentProviderError,
  type PaymentProvider,
  type ProviderEvent,
  type ProviderName,
  type ProviderPayment,
} from "@/lib/payments/payment-provider"
import { redactPayload, type CheckoutVerification } from "@/lib/payments/payment-validation"
import { TestPaymentProvider } from "@/lib/payments/test-provider"
import { deriveGuestToken, hashToken, safeEqual } from "@/lib/security/tokens"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"
import { sqlNullable } from "@/lib/supabase/rpc"

/**
 * Payment orchestration (docs/PAYMENT_FLOW.md §3). The ONLY payments module the rest of the app uses.
 *
 * Every state change goes through a database function that locks the rows involved and accepts only
 * legal transitions, so checkout verification, webhooks and reconciliation can race each other safely.
 * Functions return "effects" (paid, failed, refunded) instead of sending emails themselves; callers hand
 * them to features/contributions/effects.ts after the response.
 */

export type PaymentEffect =
  | {
      kind: "paid"
      contributionId: string
      weddingId: string
      amount: Paise
      isTest: boolean
      flagged: string | null
    }
  | { kind: "failed"; contributionId: string; weddingId: string }
  | {
      kind: "refunded"
      contributionId: string
      weddingId: string
      refundId: string
      amount: Paise
    }

export type ContributionStatus =
  "pending" | "paid" | "failed" | "expired" | "refunded" | "partially_refunded"

export interface CheckoutSession {
  contributionId: string
  token: string
  amount: Paise
  isTest: boolean
  checkout:
    | {
        kind: "razorpay"
        keyId: string
        orderId: string
        amount: Paise
        currency: "INR"
        description: string
        prefill: { name: string; email: string }
      }
    | { kind: "simulated"; url: string }
}

type Db = ReturnType<typeof createSupabaseAdminClient>

function db(): Db {
  return createSupabaseAdminClient()
}

const UNAVAILABLE = fail(
  "SERVICE_UNAVAILABLE",
  "Online contributions aren't open right now. Please try again later."
)

// --- Receipts (guest's own contribution, proven by the secret token) -----------------------------

export interface Receipt {
  id: string
  status: ContributionStatus
  /** The gift (what the couple receives). */
  amount: Paise
  /** The guest's convenience fee. */
  feeAmount: Paise
  /** What the guest is charged: amount + feeAmount. */
  totalAmount: Paise
  refundedAmount: Paise
  guestName: string
  message: string | null
  isAnonymous: boolean
  isTest: boolean
  expiresAt: string
  paidAt: string | null
  createdAt: string
  itemId: string
  itemTitle: string
  itemType: "cash" | "physical"
  weddingSlug: string
  partnerOneName: string
  partnerTwoName: string
  provider: ProviderName | null
  providerOrderId: string | null
  paymentStatus: string | null
  failureReason: string | null
}

const CONTRIBUTION_STATUSES: readonly ContributionStatus[] = [
  "pending",
  "paid",
  "failed",
  "expired",
  "refunded",
  "partially_refunded",
]

/** The guest's receipt, or null when the id/token pair doesn't match. */
export async function getReceipt(contributionId: string, token: string): Promise<Receipt | null> {
  // The token is derived from the id; check it before touching the database.
  if (!safeEqual(deriveGuestToken("contribution", contributionId), token)) return null
  const { data, error } = await db()
    .rpc("get_contribution_receipt", {
      p_contribution_id: contributionId,
      p_token_hash: hashToken(token),
    })
    .maybeSingle()
  if (error) throw new Error(`Could not load the receipt (${error.code ?? "unknown"})`)
  if (!data) return null
  return {
    id: data.id,
    status: (CONTRIBUTION_STATUSES as readonly string[]).includes(data.status)
      ? (data.status as ContributionStatus)
      : "pending",
    amount: Number(data.amount),
    feeAmount: Number(data.fee_amount),
    totalAmount: Number(data.amount) + Number(data.fee_amount),
    refundedAmount: Number(data.refunded_amount),
    guestName: data.guest_name,
    message: data.message ?? null,
    isAnonymous: data.is_anonymous,
    isTest: data.is_test,
    expiresAt: data.expires_at,
    paidAt: data.paid_at ?? null,
    createdAt: data.created_at,
    itemId: data.item_id,
    itemTitle: data.item_title,
    itemType: data.item_type === "physical" ? "physical" : "cash",
    weddingSlug: data.wedding_slug,
    partnerOneName: data.partner_one_name,
    partnerTwoName: data.partner_two_name,
    provider: data.provider === "razorpay" || data.provider === "test" ? data.provider : null,
    providerOrderId: data.provider_order_id ?? null,
    paymentStatus: data.payment_status ?? null,
    failureReason: data.failure_reason ?? null,
  }
}

/** Status only, no personal data (polling). */
export async function getContributionStatus(
  contributionId: string
): Promise<{ status: ContributionStatus; isTest: boolean } | null> {
  const { data, error } = await db()
    .rpc("get_contribution_status", { p_contribution_id: contributionId })
    .maybeSingle()
  if (error) throw new Error(`Could not load the status (${error.code ?? "unknown"})`)
  if (!data) return null
  return {
    status: (CONTRIBUTION_STATUSES as readonly string[]).includes(data.status)
      ? (data.status as ContributionStatus)
      : "pending",
    isTest: data.is_test,
  }
}

function sessionFor(
  provider: PaymentProvider,
  input: {
    contributionId: string
    token: string
    amount: Paise
    orderId: string
    itemTitle: string
    guestName: string
    guestEmail: string
  }
): CheckoutSession {
  const base = {
    contributionId: input.contributionId,
    token: input.token,
    amount: input.amount,
    isTest: provider.isTestMode,
  }
  if (provider.checkout.kind === "simulated") {
    return {
      ...base,
      checkout: {
        kind: "simulated",
        url: `/checkout/simulate?contribution=${input.contributionId}&token=${input.token}`,
      },
    }
  }
  return {
    ...base,
    checkout: {
      kind: "razorpay",
      keyId: provider.checkout.keyId,
      orderId: input.orderId,
      amount: input.amount,
      currency: "INR",
      description: input.itemTitle.slice(0, 100),
      prefill: { name: input.guestName, email: input.guestEmail },
    },
  }
}

// --- Starting a contribution ----------------------------------------------------------------------

const OUTCOME_MESSAGES: Record<
  string,
  (min: Paise | null, max: Paise | null) => ActionResult<never>
> = {
  item_unavailable: () =>
    fail("NOT_FOUND", "This wishlist item is no longer available for contributions."),
  closed: () => fail("CONFLICT", "This item isn't accepting contributions right now."),
  fully_funded: () =>
    fail("CONFLICT", "This dream has just been fully funded — thank you for thinking of them!"),
  anonymous_not_allowed: () =>
    fail("VALIDATION_ERROR", "The couple would love to know who you are.", {
      isAnonymous: ["Anonymous contributions are turned off for this wedding."],
    }),
  amount_too_low: (min) =>
    fail("VALIDATION_ERROR", "Please check the amount.", {
      amount: [min ? `The minimum is ${formatINR(min)}` : "Please enter a larger amount"],
    }),
  amount_too_high: (_min, max) =>
    fail("VALIDATION_ERROR", "Please check the amount.", {
      amount: [max ? `The maximum is ${formatINR(max)}` : "Please enter a smaller amount"],
    }),
  would_overfund: (_min, max) =>
    fail("CONFLICT", "That's more than this dream still needs.", {
      amount: [
        max
          ? `You can contribute up to ${formatINR(max)} towards this dream right now.`
          : "Please enter a smaller amount.",
      ],
    }),
}

/** Creates a pending contribution and a provider order, returning what the browser needs to pay. */
export async function startCheckout(
  input: StartContributionInput,
  itemTitle: string
): Promise<ActionResult<CheckoutSession>> {
  const provider = getPaymentProvider()
  if (!provider) return UNAVAILABLE

  const client = db()
  const contributionId = randomUUID()
  const token = deriveGuestToken("contribution", contributionId)
  // The guest pays the gift plus the convenience fee; the couple receives the full gift.
  const feeAmount = guestFee(input.amount, getGuestFeeBps())
  const totalAmount = input.amount + feeAmount

  const created = await client
    .rpc("create_pending_contribution", {
      p_contribution_id: contributionId,
      p_item_id: input.itemId,
      p_amount: input.amount,
      p_guest_name: input.guestName,
      p_guest_email: input.guestEmail,
      p_message: sqlNullable(input.message || null),
      p_is_anonymous: input.isAnonymous,
      p_access_token_hash: hashToken(token),
      p_is_test: provider.isTestMode,
      p_fee_amount: feeAmount,
    })
    .maybeSingle()
  if (created.error || !created.data) {
    console.error("[payments] could not create contribution", { code: created.error?.code })
    return fail("INTERNAL_ERROR", "Something went wrong on our side. Please try again in a moment.")
  }
  const { outcome, wedding_id: weddingId, min_amount: min, max_amount: max } = created.data
  if (outcome !== "created") {
    const toFailure = OUTCOME_MESSAGES[outcome] ?? OUTCOME_MESSAGES.closed
    return toFailure(min === null ? null : Number(min), max === null ? null : Number(max))
  }

  let orderId: string
  try {
    ;({ orderId } = await provider.createOrder({
      amount: totalAmount,
      receipt: contributionId,
      notes: { contribution_id: contributionId, wedding_id: weddingId, item_id: input.itemId },
    }))
  } catch (error) {
    // The pending contribution simply expires; nothing was charged.
    console.error("[payments] order creation failed", {
      code: error instanceof PaymentProviderError ? error.code : "unknown",
    })
    return fail(
      "SERVICE_UNAVAILABLE",
      "We couldn't start the payment just now. Please try again in a moment."
    )
  }

  const attached = await client.rpc("attach_payment_order", {
    p_contribution_id: contributionId,
    p_provider: provider.name,
    p_order_id: orderId,
    p_is_test: provider.isTestMode,
  })
  if (attached.error) {
    console.error("[payments] could not record the order", { code: attached.error.code })
    return fail("INTERNAL_ERROR", "Something went wrong on our side. Please try again in a moment.")
  }

  return ok(
    sessionFor(provider, {
      contributionId,
      token,
      amount: totalAmount,
      orderId,
      itemTitle,
      guestName: input.guestName,
      guestEmail: input.guestEmail,
    })
  )
}

/** Re-opens checkout for a pending contribution (e.g. the guest closed the payment window). */
export async function resumeCheckout(
  contributionId: string,
  token: string,
  guestEmail: string | null = null
): Promise<ActionResult<CheckoutSession>> {
  const provider = getPaymentProvider()
  if (!provider) return UNAVAILABLE
  const receipt = await getReceipt(contributionId, token)
  if (!receipt) return fail("NOT_FOUND", "We couldn't find that contribution.")
  if (receipt.status === "paid" || receipt.status === "partially_refunded") {
    return fail("CONFLICT", "This contribution has already been paid. Thank you!")
  }
  if (
    receipt.status !== "pending" ||
    new Date(receipt.expiresAt).getTime() <= Date.now() ||
    !receipt.providerOrderId ||
    receipt.provider !== provider.name
  ) {
    return fail("CONFLICT", "This checkout has expired. Please start a new contribution.")
  }
  return ok(
    sessionFor(provider, {
      contributionId,
      token,
      amount: receipt.totalAmount,
      orderId: receipt.providerOrderId,
      itemTitle: receipt.itemTitle,
      guestName: receipt.guestName,
      guestEmail: guestEmail ?? "",
    })
  )
}

// --- Applying provider-confirmed state ------------------------------------------------------------

type Source = "checkout_verify" | "webhook" | "reconcile" | "admin"

export interface ApplyResult {
  /** applied / duplicate / stale / ignored / unknown_order / amount_mismatch / unknown_payment / … */
  outcome: string
  effects: PaymentEffect[]
  contributionStatus: ContributionStatus | null
}

/** Records a provider-confirmed payment or refund state. Idempotent. */
export async function applyProviderEvent(
  providerName: ProviderName,
  event: ProviderEvent,
  source: Source
): Promise<ApplyResult> {
  const client = db()

  if (event.kind === "ignored") return { outcome: "ignored", effects: [], contributionStatus: null }

  if (event.kind === "payment") {
    const payment = event.payment
    if (!payment.orderId) return { outcome: "unknown_order", effects: [], contributionStatus: null }
    const { data, error } = await client
      .rpc("record_payment_update", {
        p_provider: providerName,
        p_order_id: payment.orderId,
        p_payment_id: payment.paymentId,
        p_status: event.status,
        p_amount: payment.amount,
        p_method: sqlNullable(payment.method),
        p_failure_reason: sqlNullable(payment.failureReason),
        p_source: source,
        p_event_id: event.eventId,
      })
      .maybeSingle()
    if (error || !data) throw new Error(`record_payment_update failed (${error?.code ?? "no row"})`)

    const effects: PaymentEffect[] = []
    const status = (data.contribution_status as ContributionStatus | null) ?? null
    if (data.outcome === "applied" && data.contribution_id && data.wedding_id) {
      if (data.newly_paid) {
        effects.push({
          kind: "paid",
          contributionId: data.contribution_id,
          weddingId: data.wedding_id,
          amount: payment.amount,
          isTest: providerName === "test" || (getPaymentProvider()?.isTestMode ?? false),
          flagged: data.flagged_reason ?? null,
        })
      } else if (event.status === "failed" && status === "failed") {
        effects.push({
          kind: "failed",
          contributionId: data.contribution_id,
          weddingId: data.wedding_id,
        })
      }
    }
    return { outcome: data.outcome, effects, contributionStatus: status }
  }

  const refund = event.refund
  const { data, error } = await client
    .rpc("record_refund", {
      p_provider: providerName,
      p_provider_payment_id: refund.paymentId,
      p_provider_refund_id: refund.refundId,
      p_amount: refund.amount,
      p_status: refund.status,
      p_reason: sqlNullable<string>(null),
      p_initiated_by: sqlNullable<string>(null),
      p_source: source,
      p_event_id: event.eventId,
    })
    .maybeSingle()
  if (error || !data) throw new Error(`record_refund failed (${error?.code ?? "no row"})`)
  const effects: PaymentEffect[] =
    data.outcome === "applied" &&
    refund.status === "processed" &&
    data.contribution_id &&
    data.wedding_id &&
    data.refund_id
      ? [
          {
            kind: "refunded",
            contributionId: data.contribution_id,
            weddingId: data.wedding_id,
            refundId: data.refund_id,
            amount: refund.amount,
          },
        ]
      : []
  return {
    outcome: data.outcome,
    effects,
    contributionStatus: (data.contribution_status as ContributionStatus | null) ?? null,
  }
}

/** Stores a provider event durably and idempotently. Returns null when it was already handled. */
export async function recordProviderEvent(
  providerName: ProviderName,
  event: { eventId: string; eventType: string },
  payload: unknown
): Promise<{ id: string } | null> {
  const { data, error } = await db()
    .rpc("record_payment_event", {
      p_provider: providerName,
      p_event_id: event.eventId,
      p_event_type: event.eventType,
      p_payload: redactPayload(payload) as never,
    })
    .maybeSingle()
  if (error || !data) throw new Error(`record_payment_event failed (${error?.code ?? "no row"})`)
  if (!data.is_new && (data.status === "processed" || data.status === "ignored")) return null
  return { id: data.id }
}

export async function finishProviderEvent(
  id: string,
  status: "processed" | "ignored" | "failed",
  errorMessage: string | null = null
): Promise<void> {
  const { error } = await db().rpc("finish_payment_event", {
    p_id: id,
    p_status: status,
    p_error: sqlNullable(errorMessage),
  })
  if (error) console.error("[payments] could not finish event", { code: error.code })
}

// --- Checkout verification (browser → server) -----------------------------------------------------

/**
 * Verifies the signature Razorpay Checkout gave the browser, then confirms the payment's real state
 * with the provider API before recording it. A redirect or a signature alone never marks money paid.
 */
export async function verifyCheckout(
  input: CheckoutVerification
): Promise<ActionResult<{ status: ContributionStatus; effects: PaymentEffect[] }>> {
  const provider = getPaymentProvider()
  if (!provider || provider.name !== "razorpay") return UNAVAILABLE

  const receipt = await getReceipt(input.contributionId, input.token)
  if (!receipt || receipt.providerOrderId !== input.orderId) {
    return fail("NOT_FOUND", "We couldn't match this payment to your contribution.")
  }
  if (!provider.verifyCheckoutSignature(input)) {
    console.warn("[payments] checkout signature mismatch", { contribution: input.contributionId })
    return fail(
      "FORBIDDEN",
      "We couldn't verify this payment. If you were charged, it will be confirmed shortly."
    )
  }

  let payment: ProviderPayment
  try {
    payment = await provider.fetchPayment(input.paymentId)
  } catch (error) {
    // The webhook or reconciliation will confirm it; the guest sees "confirming".
    console.error("[payments] could not fetch payment", {
      code: error instanceof PaymentProviderError ? error.code : "unknown",
    })
    return ok({ status: receipt.status, effects: [] })
  }
  if (payment.orderId !== input.orderId) {
    return fail("FORBIDDEN", "We couldn't verify this payment.")
  }
  if (payment.status === "created") return ok({ status: receipt.status, effects: [] })

  const status = payment.status === "refunded" ? "captured" : payment.status
  const result = await applyProviderEvent(
    "razorpay",
    {
      kind: "payment",
      eventId: `verify_${payment.paymentId}_${status}`,
      eventType: `checkout.${status}`,
      status,
      payment,
    },
    "checkout_verify"
  )
  return ok({ status: result.contributionStatus ?? receipt.status, effects: result.effects })
}

// --- Reconciliation -------------------------------------------------------------------------------

const PRIORITY: Record<string, number> = {
  captured: 3,
  refunded: 3,
  authorized: 2,
  failed: 1,
  created: 0,
}

/** Asks the provider what happened to an order and records it (source: reconcile). */
export async function reconcileOrder(orderId: string): Promise<ApplyResult> {
  const provider = getPaymentProvider()
  if (!provider || provider.name !== "razorpay") {
    return { outcome: "unsupported", effects: [], contributionStatus: null }
  }
  const payments = await provider.fetchOrderPayments(orderId)
  const best = [...payments].sort(
    (a, b) => (PRIORITY[b.status] ?? 0) - (PRIORITY[a.status] ?? 0)
  )[0]
  if (!best || best.status === "created") {
    return { outcome: "no_payment", effects: [], contributionStatus: null }
  }
  const status = best.status === "refunded" ? "captured" : best.status
  return applyProviderEvent(
    "razorpay",
    {
      kind: "payment",
      eventId: `reconcile_${best.paymentId}_${status}`,
      eventType: `reconcile.${status}`,
      status,
      payment: { ...best, orderId },
    },
    "reconcile"
  )
}

/**
 * For the guest's pending page: if the webhook hasn't arrived after a short while, ask the provider.
 * Returns the current status either way.
 */
export async function refreshCheckoutStatus(
  contributionId: string,
  token: string
): Promise<{ status: ContributionStatus; isTest: boolean; effects: PaymentEffect[] } | null> {
  const receipt = await getReceipt(contributionId, token)
  if (!receipt) return null
  const ageMs = Date.now() - new Date(receipt.createdAt).getTime()
  if (
    (receipt.status === "pending" || receipt.status === "expired") &&
    receipt.provider === "razorpay" &&
    receipt.providerOrderId &&
    ageMs > 20_000
  ) {
    try {
      const result = await reconcileOrder(receipt.providerOrderId)
      if (result.contributionStatus) {
        return {
          status: result.contributionStatus,
          isTest: receipt.isTest,
          effects: result.effects,
        }
      }
    } catch (error) {
      console.error("[payments] on-demand reconciliation failed", {
        code: error instanceof PaymentProviderError ? error.code : "unknown",
      })
    }
  }
  return { status: receipt.status, isTest: receipt.isTest, effects: [] }
}

/** Scheduled job: checkouts stuck in created/authorized for over 10 minutes. */
export async function reconcileStuckPayments(): Promise<{
  checked: number
  effects: PaymentEffect[]
}> {
  const { data, error } = await db().rpc("get_payments_to_reconcile", {
    p_min_age_seconds: 600,
    p_limit: 50,
  })
  if (error) throw new Error(`Could not list stuck payments (${error.code ?? "unknown"})`)
  const effects: PaymentEffect[] = []
  for (const row of data ?? []) {
    try {
      const result = await reconcileOrder(row.provider_order_id)
      effects.push(...result.effects)
    } catch (failure) {
      console.error("[payments] reconciliation failed", {
        code: failure instanceof PaymentProviderError ? failure.code : "unknown",
      })
    }
  }
  return { checked: data?.length ?? 0, effects }
}

// --- Simulator (development only) -----------------------------------------------------------------

export async function simulatePayment(
  contributionId: string,
  token: string,
  outcome: "captured" | "failed"
): Promise<ActionResult<{ status: ContributionStatus; effects: PaymentEffect[] }>> {
  const provider = getPaymentProvider()
  if (!(provider instanceof TestPaymentProvider)) {
    return fail("FORBIDDEN", "Simulated payments are only available in development.")
  }
  const receipt = await getReceipt(contributionId, token)
  if (!receipt || receipt.provider !== "test" || !receipt.providerOrderId) {
    return fail("NOT_FOUND", "We couldn't find that test checkout.")
  }
  const event = provider.simulateEvent(receipt.providerOrderId, receipt.totalAmount, outcome)
  const stored = await recordProviderEvent("test", event, { simulated: true, ...event })
  if (!stored) return ok({ status: receipt.status, effects: [] })
  try {
    const result = await applyProviderEvent("test", event, "webhook")
    await finishProviderEvent(stored.id, "processed")
    return ok({ status: result.contributionStatus ?? receipt.status, effects: result.effects })
  } catch (error) {
    await finishProviderEvent(
      stored.id,
      "failed",
      error instanceof Error ? error.message : "unknown"
    )
    throw error
  }
}

// --- Refunds (administrators) ---------------------------------------------------------------------

/**
 * Refunds part or all of a verified contribution through the provider, then records it in the ledger.
 * A pending provider refund is completed later by its webhook.
 */
export async function refundContribution(input: {
  contributionId: string
  amount: Paise
  reason: string
  adminId: string
}): Promise<
  ActionResult<{ status: "pending" | "processed" | "failed"; effects: PaymentEffect[] }>
> {
  const client = db()
  const { data: payment, error } = await client
    .from("payments")
    .select("id, provider, provider_payment_id, amount, status, is_test")
    .eq("contribution_id", input.contributionId)
    .in("status", ["captured", "partially_refunded"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) return fail("INTERNAL_ERROR", "Could not load the payment.")
  if (!payment?.provider_payment_id) {
    return fail("CONFLICT", "Only verified, captured payments can be refunded.")
  }

  const { data: refunds } = await client
    .from("refunds")
    .select("amount, status")
    .eq("payment_id", payment.id)
    .in("status", ["pending", "processed"])
  const committed = (refunds ?? []).reduce((sum, row) => sum + Number(row.amount), 0)
  const refundable = Number(payment.amount) - committed
  if (input.amount > refundable) {
    return fail("VALIDATION_ERROR", "That's more than can still be refunded.", {
      amount: [`At most ${formatINR(Math.max(0, refundable))} can be refunded.`],
    })
  }

  let provider: PaymentProvider | null
  if (payment.provider === "test") {
    try {
      provider = new TestPaymentProvider()
    } catch {
      return fail("FORBIDDEN", "Test payments can't be refunded in production.")
    }
  } else {
    provider = getPaymentProvider()
    if (!provider || provider.name !== "razorpay") return UNAVAILABLE
  }

  let providerRefund
  try {
    providerRefund = await provider.refund({
      paymentId: payment.provider_payment_id,
      amount: input.amount,
      notes: { contribution_id: input.contributionId },
    })
  } catch (failure) {
    console.error("[payments] refund failed", {
      code: failure instanceof PaymentProviderError ? failure.code : "unknown",
    })
    return fail(
      "SERVICE_UNAVAILABLE",
      failure instanceof PaymentProviderError && !failure.retryable
        ? `The payment provider declined the refund (${failure.code}).`
        : "The payment provider couldn't be reached. Please try again."
    )
  }

  const { data: recorded, error: recordError } = await client
    .rpc("record_refund", {
      p_provider: payment.provider,
      p_provider_payment_id: payment.provider_payment_id,
      p_provider_refund_id: providerRefund.refundId,
      p_amount: providerRefund.amount,
      p_status: providerRefund.status,
      p_reason: input.reason,
      p_initiated_by: input.adminId,
      p_source: "admin",
      p_event_id: sqlNullable<string>(null),
    })
    .maybeSingle()
  if (recordError || !recorded) {
    // The provider accepted the refund; its webhook will record it. Surface for follow-up.
    console.error("[payments] refund accepted by provider but not recorded", {
      code: recordError?.code ?? "no row",
    })
    return fail(
      "INTERNAL_ERROR",
      "The refund was sent to the payment provider but couldn't be recorded yet. It will be recorded when the provider confirms it."
    )
  }

  await client.rpc("log_admin_action", {
    p_admin_id: input.adminId,
    p_action: "payment.refund",
    p_target_type: "contribution",
    p_target_id: input.contributionId,
    p_reason: input.reason,
    p_metadata: {
      amount: providerRefund.amount,
      provider_refund_id: providerRefund.refundId,
      status: providerRefund.status,
    },
  })

  const effects: PaymentEffect[] =
    providerRefund.status === "processed" &&
    recorded.contribution_id &&
    recorded.wedding_id &&
    recorded.refund_id
      ? [
          {
            kind: "refunded",
            contributionId: recorded.contribution_id,
            weddingId: recorded.wedding_id,
            refundId: recorded.refund_id,
            amount: providerRefund.amount,
          },
        ]
      : []
  return ok({ status: providerRefund.status, effects })
}

/** Re-runs a stored webhook event that failed (admin reconciliation). */
export async function reprocessStoredEvent(eventRowId: string): Promise<ApplyResult | null> {
  const client = db()
  const { data } = await client
    .from("payment_events")
    .select("id, provider, provider_event_id, payload, status")
    .eq("id", eventRowId)
    .maybeSingle()
  if (!data || data.status === "processed") return null
  if (data.provider !== "razorpay") return null
  const provider = getWebhookProvider()
  if (!provider) return null
  const headers = new Headers({ "x-razorpay-event-id": data.provider_event_id })
  const event = provider.parseWebhookEvent(JSON.stringify(data.payload), headers)
  try {
    const result = await applyProviderEvent("razorpay", event, "admin")
    await finishProviderEvent(data.id, result.outcome === "ignored" ? "ignored" : "processed")
    return result
  } catch (error) {
    await finishProviderEvent(data.id, "failed", error instanceof Error ? error.message : "unknown")
    throw error
  }
}
