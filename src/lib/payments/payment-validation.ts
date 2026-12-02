import { z } from "zod"

/**
 * Validation for everything that crosses a trust boundary in the payment flow: browser checkout
 * results, provider API responses and webhook payloads. Also the payment state machine, mirrored from
 * the database (record_payment_update) so it can be unit-tested and documented in one place.
 */

// --- Identifiers ---------------------------------------------------------------------------------

/** Razorpay ids: prefix + 14 alphanumerics (e.g. order_EKwxwAgItmmXdp). Kept tolerant on length. */
const razorpayId = (prefix: string) =>
  z.string().regex(new RegExp(`^${prefix}_[A-Za-z0-9]{6,40}$`), `Invalid ${prefix} id`)

/** Simulator ids. */
const testId = (prefix: string) =>
  z.string().regex(new RegExp(`^test_${prefix}_[A-Za-z0-9_-]{6,60}$`), `Invalid test ${prefix} id`)

export const orderIdSchema = z.union([razorpayId("order"), testId("order")])
export const paymentIdSchema = z.union([razorpayId("pay"), testId("pay")])

/** What the browser posts back after Razorpay Checkout reports success. */
export const checkoutVerificationSchema = z.object({
  contributionId: z.uuid(),
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  orderId: orderIdSchema,
  paymentId: paymentIdSchema,
  signature: z.string().regex(/^[0-9a-f]{64}$/i, "Invalid signature"),
})

export type CheckoutVerification = z.infer<typeof checkoutVerificationSchema>

// --- Razorpay API / webhook entities -------------------------------------------------------------

const paise = z.number().int().nonnegative()

export const razorpayPaymentEntity = z.object({
  id: z.string().min(1).max(64),
  amount: paise,
  currency: z.string().min(3).max(3),
  status: z.enum(["created", "authorized", "captured", "refunded", "failed"]),
  order_id: z.string().max(64).nullable().optional(),
  method: z.string().max(40).nullable().optional(),
  error_description: z.string().max(500).nullable().optional(),
  error_reason: z.string().max(200).nullable().optional(),
})

export const razorpayRefundEntity = z.object({
  id: z.string().min(1).max(64),
  payment_id: z.string().min(1).max(64),
  amount: paise,
  status: z.enum(["pending", "processed", "failed"]),
})

export const razorpayOrderEntity = z.object({
  id: z.string().min(1).max(64),
  amount: paise,
  status: z.string(),
})

export const razorpayWebhookSchema = z.object({
  event: z.string().min(1).max(80),
  created_at: z.number().optional(),
  payload: z
    .object({
      payment: z.object({ entity: razorpayPaymentEntity }).optional(),
      refund: z.object({ entity: razorpayRefundEntity }).optional(),
      order: z.object({ entity: razorpayOrderEntity }).optional(),
    })
    .default({}),
})

export const razorpayCollectionSchema = z.object({
  items: z.array(razorpayPaymentEntity),
})

// --- State machine (mirrors public.record_payment_update) ----------------------------------------

export type PaymentStatus =
  "created" | "authorized" | "captured" | "failed" | "partially_refunded" | "refunded"

export type PaymentUpdate = "authorized" | "captured" | "failed"

export type TransitionOutcome = "applied" | "duplicate" | "stale"

/**
 * What happens when the provider reports `update` for a payment currently in `current`:
 *   captured  — from created/authorized/failed (a successful retry is never discarded)
 *   authorized — from created/failed
 *   failed    — from created/authorized; never downgrades a capture
 */
export function paymentTransition(
  current: PaymentStatus,
  update: PaymentUpdate
): TransitionOutcome {
  const settled =
    current === "captured" || current === "partially_refunded" || current === "refunded"
  switch (update) {
    case "captured":
      return settled ? "duplicate" : "applied"
    case "authorized":
      if (current === "authorized") return "duplicate"
      return current === "created" || current === "failed" ? "applied" : "stale"
    case "failed":
      if (settled) return "stale"
      return current === "failed" ? "duplicate" : "applied"
  }
}

// --- Stored payloads ------------------------------------------------------------------------------

const PERSONAL_KEYS = new Set([
  "email",
  "contact",
  "card",
  "vpa",
  "bank_account",
  "upi",
  "customer_details",
  "acquirer_data",
  "token",
  "billing_address",
  "shipping_address",
])

/**
 * Removes payer details (email, phone, card, UPI handle, bank account) from a webhook payload before it
 * is stored. We keep what is needed to audit and reprocess the event, not the payer's personal data.
 */
export function redactPayload(value: unknown, depth = 0): unknown {
  if (depth > 8) return "[truncated]"
  if (Array.isArray(value))
    return value.slice(0, 50).map((entry) => redactPayload(entry, depth + 1))
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value)) {
      result[key] = PERSONAL_KEYS.has(key.toLowerCase())
        ? "[redacted]"
        : redactPayload(entry, depth + 1)
    }
    return result
  }
  if (typeof value === "string" && value.length > 500) return `${value.slice(0, 500)}…`
  return value
}
