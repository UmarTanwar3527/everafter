import type { Paise } from "@/lib/money"

/**
 * Provider-independent payment interface (docs/PAYMENT_FLOW.md §2). Nothing outside src/lib/payments
 * knows which provider is configured: the app talks to payment-service.ts, which talks to this.
 */

export type ProviderName = "razorpay" | "test"

export interface CreateOrderInput {
  amount: Paise
  /** Our reference (the contribution id). */
  receipt: string
  /** Ids only — never personal data. */
  notes: Record<string, string>
}

export type ProviderPaymentStatus = "created" | "authorized" | "captured" | "failed" | "refunded"

/** A payment as the provider reports it, normalised. */
export interface ProviderPayment {
  paymentId: string
  orderId: string | null
  amount: Paise
  currency: string
  status: ProviderPaymentStatus
  method: string | null
  failureReason: string | null
}

export type ProviderRefundStatus = "pending" | "processed" | "failed"

export interface ProviderRefund {
  refundId: string
  paymentId: string
  amount: Paise
  status: ProviderRefundStatus
}

/** A verified webhook event, normalised to what our records care about. */
export type ProviderEvent =
  | {
      kind: "payment"
      eventId: string
      eventType: string
      status: "authorized" | "captured" | "failed"
      payment: ProviderPayment
    }
  | { kind: "refund"; eventId: string; eventType: string; refund: ProviderRefund }
  | { kind: "ignored"; eventId: string; eventType: string }

/** What the browser needs to open checkout. Never contains secrets. */
export type CheckoutConfig = { kind: "razorpay"; keyId: string } | { kind: "simulated" }

export class PaymentProviderError extends Error {
  constructor(
    message: string,
    /** Provider error code, safe to log (no personal data). */
    public readonly code: string,
    /** True when retrying later could succeed (network, 5xx, rate limit). */
    public readonly retryable = false
  ) {
    super(message)
    this.name = "PaymentProviderError"
  }
}

export interface PaymentProvider {
  readonly name: ProviderName
  /** True when no real money moves: Razorpay test keys or the local simulator. */
  readonly isTestMode: boolean
  readonly checkout: CheckoutConfig

  createOrder(input: CreateOrderInput): Promise<{ orderId: string }>
  /** Verifies the signature the browser received from checkout. Constant-time; never throws. */
  verifyCheckoutSignature(input: { orderId: string; paymentId: string; signature: string }): boolean
  /** Verifies a webhook against the raw request body. Constant-time; never throws. */
  verifyWebhookSignature(rawBody: string, signature: string | null): boolean
  /** Parses a webhook whose signature has already been verified. Throws on malformed payloads. */
  parseWebhookEvent(rawBody: string, headers: Headers): ProviderEvent
  fetchPayment(paymentId: string): Promise<ProviderPayment>
  fetchOrderPayments(orderId: string): Promise<ProviderPayment[]>
  refund(input: {
    paymentId: string
    amount: Paise
    notes: Record<string, string>
  }): Promise<ProviderRefund>
}
