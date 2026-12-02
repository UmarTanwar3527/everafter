import "server-only"

import { z } from "zod"

import type { Paise } from "@/lib/money"
import {
  PaymentProviderError,
  type CheckoutConfig,
  type CreateOrderInput,
  type PaymentProvider,
  type ProviderEvent,
  type ProviderPayment,
  type ProviderRefund,
} from "@/lib/payments/payment-provider"
import {
  razorpayCollectionSchema,
  razorpayOrderEntity,
  razorpayPaymentEntity,
  razorpayRefundEntity,
  razorpayWebhookSchema,
} from "@/lib/payments/payment-validation"
import { hashToken, hmacSha256Hex, safeEqual } from "@/lib/security/tokens"

/**
 * Razorpay over its REST API (no SDK lock-in). Only this file knows Razorpay's request and payload
 * formats. Behaviour follows Razorpay's Orders, Payments, Refunds and Webhooks documentation; confirm
 * against the current docs and in test mode before activation (docs/PAYMENT_FLOW.md §7).
 *
 *   Orders:    POST /v1/orders                       { amount, currency, receipt, notes }
 *   Payments:  GET  /v1/payments/:id, GET /v1/orders/:id/payments
 *   Refunds:   POST /v1/payments/:id/refund          { amount, speed: "normal", notes }
 *   Checkout:  signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret)
 *   Webhooks:  X-Razorpay-Signature = HMAC_SHA256(raw body, webhook_secret); X-Razorpay-Event-Id
 */

const API = "https://api.razorpay.com/v1"
const TIMEOUT_MS = 10_000

export interface RazorpayCredentials {
  keyId: string
  keySecret: string
  webhookSecret: string
}

type PaymentEntity = z.infer<typeof razorpayPaymentEntity>

function toPayment(entity: PaymentEntity): ProviderPayment {
  return {
    paymentId: entity.id,
    orderId: entity.order_id ?? null,
    amount: entity.amount,
    currency: entity.currency,
    status: entity.status,
    method: entity.method ?? null,
    failureReason: entity.error_description ?? entity.error_reason ?? null,
  }
}

const errorBody = z.object({
  error: z.object({ code: z.string().optional(), description: z.string().optional() }).optional(),
})

export class RazorpayProvider implements PaymentProvider {
  readonly name = "razorpay" as const
  readonly isTestMode: boolean
  readonly checkout: CheckoutConfig

  constructor(private readonly credentials: RazorpayCredentials) {
    this.isTestMode = credentials.keyId.startsWith("rzp_test_")
    this.checkout = { kind: "razorpay", keyId: credentials.keyId }
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    schema: z.ZodType<T>,
    body?: unknown
  ): Promise<T> {
    const auth = Buffer.from(`${this.credentials.keyId}:${this.credentials.keySecret}`).toString(
      "base64"
    )
    let response: Response
    try {
      response = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Basic ${auth}`,
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      })
    } catch (error) {
      const name = error instanceof Error ? error.name : "unknown"
      throw new PaymentProviderError("Could not reach Razorpay", `network:${name}`, true)
    }

    const json: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      const parsed = errorBody.safeParse(json)
      const code = parsed.success ? (parsed.data.error?.code ?? "UNKNOWN") : "UNKNOWN"
      const retryable = response.status >= 500 || response.status === 429
      throw new PaymentProviderError(
        parsed.success ? (parsed.data.error?.description ?? "Razorpay error") : "Razorpay error",
        `${response.status}:${code}`,
        retryable
      )
    }

    const parsed = schema.safeParse(json)
    if (!parsed.success) {
      throw new PaymentProviderError("Unexpected response from Razorpay", "invalid_response")
    }
    return parsed.data
  }

  async createOrder({ amount, receipt, notes }: CreateOrderInput): Promise<{ orderId: string }> {
    const order = await this.request("POST", "/orders", razorpayOrderEntity, {
      amount,
      currency: "INR",
      receipt: receipt.slice(0, 40),
      notes,
    })
    if (order.amount !== amount) {
      throw new PaymentProviderError("Order amount does not match", "amount_mismatch")
    }
    return { orderId: order.id }
  }

  verifyCheckoutSignature({
    orderId,
    paymentId,
    signature,
  }: {
    orderId: string
    paymentId: string
    signature: string
  }): boolean {
    const expected = hmacSha256Hex(this.credentials.keySecret, `${orderId}|${paymentId}`)
    return safeEqual(expected, signature.toLowerCase())
  }

  verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
    if (!signature || !/^[0-9a-f]{64}$/i.test(signature)) return false
    const expected = hmacSha256Hex(this.credentials.webhookSecret, rawBody)
    return safeEqual(expected, signature.toLowerCase())
  }

  parseWebhookEvent(rawBody: string, headers: Headers): ProviderEvent {
    const body = razorpayWebhookSchema.parse(JSON.parse(rawBody))
    // Razorpay sends a unique event id header; fall back to a digest of the signed body so a
    // re-delivery of the same body is still recognised as a duplicate.
    const headerId = headers.get("x-razorpay-event-id")?.trim()
    const eventId =
      headerId && /^[A-Za-z0-9_-]{1,128}$/.test(headerId) ? headerId : `body_${hashToken(rawBody)}`
    const eventType = body.event
    const payment = body.payload.payment?.entity
    const refund = body.payload.refund?.entity

    switch (eventType) {
      case "payment.authorized":
      case "payment.captured":
      case "payment.failed":
      case "order.paid": {
        if (!payment) throw new PaymentProviderError("Webhook without payment", "invalid_payload")
        const status =
          eventType === "payment.authorized"
            ? "authorized"
            : eventType === "payment.failed"
              ? "failed"
              : "captured"
        return { kind: "payment", eventId, eventType, status, payment: toPayment(payment) }
      }
      case "refund.created":
      case "refund.processed":
      case "refund.failed": {
        if (!refund) throw new PaymentProviderError("Webhook without refund", "invalid_payload")
        return {
          kind: "refund",
          eventId,
          eventType,
          refund: {
            refundId: refund.id,
            paymentId: refund.payment_id,
            amount: refund.amount,
            status:
              eventType === "refund.processed"
                ? "processed"
                : eventType === "refund.failed"
                  ? "failed"
                  : refund.status,
          },
        }
      }
      default:
        return { kind: "ignored", eventId, eventType }
    }
  }

  async fetchPayment(paymentId: string): Promise<ProviderPayment> {
    const entity = await this.request(
      "GET",
      `/payments/${encodeURIComponent(paymentId)}`,
      razorpayPaymentEntity
    )
    return toPayment(entity)
  }

  async fetchOrderPayments(orderId: string): Promise<ProviderPayment[]> {
    const collection = await this.request(
      "GET",
      `/orders/${encodeURIComponent(orderId)}/payments`,
      razorpayCollectionSchema
    )
    return collection.items.map(toPayment)
  }

  async refund({
    paymentId,
    amount,
    notes,
  }: {
    paymentId: string
    amount: Paise
    notes: Record<string, string>
  }): Promise<ProviderRefund> {
    const entity = await this.request(
      "POST",
      `/payments/${encodeURIComponent(paymentId)}/refund`,
      razorpayRefundEntity,
      { amount, speed: "normal", notes }
    )
    return {
      refundId: entity.id,
      paymentId: entity.payment_id,
      amount: entity.amount,
      status: entity.status,
    }
  }
}
