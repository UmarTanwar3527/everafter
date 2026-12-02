import "server-only"

import { randomBytes } from "node:crypto"

import type { Paise } from "@/lib/money"
import {
  PaymentProviderError,
  type CheckoutConfig,
  type PaymentProvider,
  type ProviderEvent,
  type ProviderPayment,
  type ProviderRefund,
} from "@/lib/payments/payment-provider"

/**
 * Simulated provider for local development (PAYMENT_PROVIDER=test). No money moves and nothing leaves
 * the server: the developer picks an outcome on /checkout/simulate and the result is fed through the
 * same pipeline as a real webhook (idempotency, totals, notifications). Every row it touches is
 * flagged is_test and labelled "Test" in the UI.
 *
 * It refuses to exist in production builds, whatever the configuration says.
 */

const id = (prefix: string) => `test_${prefix}_${randomBytes(9).toString("base64url")}`

export class TestPaymentProvider implements PaymentProvider {
  readonly name = "test" as const
  readonly isTestMode = true
  readonly checkout: CheckoutConfig = { kind: "simulated" }

  constructor(nodeEnv: string | undefined = process.env.NODE_ENV) {
    if (nodeEnv === "production") {
      throw new Error("The simulated payment provider cannot be used in production.")
    }
  }

  async createOrder(): Promise<{ orderId: string }> {
    return { orderId: id("order") }
  }

  /** The simulator never goes through browser checkout, so there is nothing to verify. */
  verifyCheckoutSignature(): boolean {
    return false
  }

  /** The simulator has no webhook endpoint; events are created server-side. */
  verifyWebhookSignature(): boolean {
    return false
  }

  parseWebhookEvent(): ProviderEvent {
    throw new PaymentProviderError("The simulator has no webhooks", "unsupported")
  }

  /** A simulated outcome for an order, shaped like a provider event. */
  simulateEvent(
    orderId: string,
    amount: Paise,
    outcome: "captured" | "failed"
  ): Extract<ProviderEvent, { kind: "payment" }> {
    return {
      kind: "payment",
      eventId: id("evt"),
      eventType: outcome === "captured" ? "payment.captured" : "payment.failed",
      status: outcome,
      payment: {
        paymentId: id("pay"),
        orderId,
        amount,
        currency: "INR",
        status: outcome,
        method: "simulated",
        failureReason: outcome === "failed" ? "Simulated failure" : null,
      },
    }
  }

  async fetchPayment(): Promise<ProviderPayment> {
    throw new PaymentProviderError("The simulator keeps no payment records", "unsupported")
  }

  async fetchOrderPayments(): Promise<ProviderPayment[]> {
    return []
  }

  async refund({
    paymentId,
    amount,
  }: {
    paymentId: string
    amount: Paise
  }): Promise<ProviderRefund> {
    return { refundId: id("rfnd"), paymentId, amount, status: "processed" }
  }
}
