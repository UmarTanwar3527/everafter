// @vitest-environment node
import { createHmac } from "node:crypto"

import { afterEach, describe, expect, it, vi } from "vitest"

import { PaymentProviderError } from "@/lib/payments/payment-provider"
import {
  checkoutVerificationSchema,
  paymentTransition,
  redactPayload,
} from "@/lib/payments/payment-validation"
import { RazorpayProvider } from "@/lib/payments/razorpay-provider"
import { TestPaymentProvider } from "@/lib/payments/test-provider"

const credentials = {
  keyId: "rzp_test_1234567890abcd",
  keySecret: "key_secret_for_tests",
  webhookSecret: "webhook_secret_for_tests",
}
const provider = new RazorpayProvider(credentials)
const hmac = (secret: string, payload: string) =>
  createHmac("sha256", secret).update(payload).digest("hex")

function webhook(event: string, payload: Record<string, unknown>) {
  const body = JSON.stringify({
    entity: "event",
    event,
    contains: Object.keys(payload),
    payload,
    created_at: 1,
  })
  return { body, signature: hmac(credentials.webhookSecret, body) }
}

const payment = (overrides: Record<string, unknown> = {}) => ({
  entity: {
    id: "pay_29QQoUBi66xm2f",
    entity: "payment",
    amount: 501000,
    currency: "INR",
    status: "captured",
    order_id: "order_9A33XWu170gUtm",
    method: "upi",
    email: "guest@example.com",
    contact: "+919876543210",
    ...overrides,
  },
})

afterEach(() => vi.unstubAllGlobals())

describe("Razorpay signatures", () => {
  it("accepts a genuine checkout signature and rejects anything else", () => {
    const signature = hmac(credentials.keySecret, "order_9A33XWu170gUtm|pay_29QQoUBi66xm2f")
    const input = { orderId: "order_9A33XWu170gUtm", paymentId: "pay_29QQoUBi66xm2f", signature }
    expect(provider.verifyCheckoutSignature(input)).toBe(true)
    expect(provider.verifyCheckoutSignature({ ...input, signature: signature.toUpperCase() })).toBe(
      true
    )
    expect(provider.verifyCheckoutSignature({ ...input, paymentId: "pay_other0000000" })).toBe(
      false
    )
    expect(provider.verifyCheckoutSignature({ ...input, signature: "0".repeat(64) })).toBe(false)
    expect(provider.verifyCheckoutSignature({ ...input, signature: "short" })).toBe(false)
  })

  it("verifies webhooks over the exact raw body", () => {
    const { body, signature } = webhook("payment.captured", { payment: payment() })
    expect(provider.verifyWebhookSignature(body, signature)).toBe(true)
    expect(provider.verifyWebhookSignature(`${body} `, signature)).toBe(false)
    expect(provider.verifyWebhookSignature(body, null)).toBe(false)
    expect(provider.verifyWebhookSignature(body, "not-hex")).toBe(false)
    expect(provider.verifyWebhookSignature(body, hmac("wrong-secret", body))).toBe(false)
  })

  it("reports test mode from the key", () => {
    expect(provider.isTestMode).toBe(true)
    expect(new RazorpayProvider({ ...credentials, keyId: "rzp_live_abc" }).isTestMode).toBe(false)
    expect(provider.checkout).toEqual({ kind: "razorpay", keyId: credentials.keyId })
  })
})

describe("Razorpay webhook parsing", () => {
  const headers = (id?: string) => new Headers(id ? { "x-razorpay-event-id": id } : {})

  it("normalises payment events", () => {
    const captured = webhook("payment.captured", { payment: payment() })
    expect(provider.parseWebhookEvent(captured.body, headers("evt_1"))).toEqual({
      kind: "payment",
      eventId: "evt_1",
      eventType: "payment.captured",
      status: "captured",
      payment: {
        paymentId: "pay_29QQoUBi66xm2f",
        orderId: "order_9A33XWu170gUtm",
        amount: 501000,
        currency: "INR",
        status: "captured",
        method: "upi",
        failureReason: null,
      },
    })

    const failed = webhook("payment.failed", {
      payment: payment({ status: "failed", error_description: "Bank declined" }),
    })
    const event = provider.parseWebhookEvent(failed.body, headers("evt_2"))
    expect(event).toMatchObject({
      kind: "payment",
      status: "failed",
      payment: { failureReason: "Bank declined" },
    })

    const orderPaid = webhook("order.paid", {
      payment: payment(),
      order: { entity: { id: "order_9A33XWu170gUtm", amount: 501000, status: "paid" } },
    })
    expect(provider.parseWebhookEvent(orderPaid.body, headers("evt_3"))).toMatchObject({
      status: "captured",
    })
  })

  it("normalises refunds and ignores events we don't use", () => {
    const refund = webhook("refund.processed", {
      refund: {
        entity: {
          id: "rfnd_FP8QHiV938haTz",
          payment_id: "pay_29QQoUBi66xm2f",
          amount: 100000,
          status: "processed",
        },
      },
      payment: payment(),
    })
    expect(provider.parseWebhookEvent(refund.body, headers("evt_4"))).toEqual({
      kind: "refund",
      eventId: "evt_4",
      eventType: "refund.processed",
      refund: {
        refundId: "rfnd_FP8QHiV938haTz",
        paymentId: "pay_29QQoUBi66xm2f",
        amount: 100000,
        status: "processed",
      },
    })
    const other = webhook("subscription.charged", {})
    expect(provider.parseWebhookEvent(other.body, headers("evt_5"))).toEqual({
      kind: "ignored",
      eventId: "evt_5",
      eventType: "subscription.charged",
    })
  })

  it("derives a stable event id when the header is missing", () => {
    const { body } = webhook("payment.captured", { payment: payment() })
    const first = provider.parseWebhookEvent(body, headers())
    const second = provider.parseWebhookEvent(body, headers("bad id with spaces"))
    expect(first.eventId).toMatch(/^body_[0-9a-f]{64}$/)
    expect(second.eventId).toBe(first.eventId)
  })

  it("rejects malformed payloads", () => {
    expect(() => provider.parseWebhookEvent("not json", headers("e"))).toThrow()
    const missing = webhook("payment.captured", {})
    expect(() => provider.parseWebhookEvent(missing.body, headers("e"))).toThrow(
      PaymentProviderError
    )
  })
})

describe("Razorpay API calls", () => {
  it("creates orders in paise with basic auth and only ids in the notes", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ id: "order_9A33XWu170gUtm", amount: 501000, status: "created" })
    )
    vi.stubGlobal("fetch", fetchMock)
    const order = await provider.createOrder({
      amount: 501000,
      receipt: "6f1c2d3e-0000-4000-8000-000000000001",
      notes: { contribution_id: "c1" },
    })
    expect(order).toEqual({ orderId: "order_9A33XWu170gUtm" })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.razorpay.com/v1/orders")
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Basic ${Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString("base64")}`
    )
    expect(JSON.parse(String(init.body))).toEqual({
      amount: 501000,
      currency: "INR",
      receipt: "6f1c2d3e-0000-4000-8000-000000000001",
      notes: { contribution_id: "c1" },
    })
  })

  it("refuses an order whose amount doesn't match", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ id: "order_x", amount: 1, status: "created" }))
    )
    await expect(
      provider.createOrder({ amount: 501000, receipt: "r", notes: {} })
    ).rejects.toMatchObject({
      code: "amount_mismatch",
    })
  })

  it("maps provider errors, marking server errors as retryable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: { code: "BAD_REQUEST_ERROR", description: "Invalid amount" } },
          { status: 400 }
        )
      )
    )
    await expect(provider.fetchPayment("pay_x")).rejects.toMatchObject({
      code: "400:BAD_REQUEST_ERROR",
      retryable: false,
    })
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("oops", { status: 503 }))
    )
    await expect(provider.fetchPayment("pay_x")).rejects.toMatchObject({ retryable: true })
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("network")))
    )
    await expect(provider.fetchPayment("pay_x")).rejects.toMatchObject({
      code: "network:TypeError",
      retryable: true,
    })
  })

  it("lists an order's payments and issues refunds", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/payments")
          ? Response.json({ entity: "collection", count: 1, items: [payment().entity] })
          : Response.json({
              id: "rfnd_1",
              payment_id: "pay_29QQoUBi66xm2f",
              amount: 1000,
              status: "pending",
            })
      )
    )
    const payments = await provider.fetchOrderPayments("order_9A33XWu170gUtm")
    expect(payments).toHaveLength(1)
    expect(payments[0]).toMatchObject({ status: "captured", amount: 501000 })
    const refund = await provider.refund({
      paymentId: "pay_29QQoUBi66xm2f",
      amount: 1000,
      notes: {},
    })
    expect(refund).toEqual({
      refundId: "rfnd_1",
      paymentId: "pay_29QQoUBi66xm2f",
      amount: 1000,
      status: "pending",
    })
  })
})

describe("payment state machine (mirrors the database)", () => {
  it.each([
    ["created", "captured", "applied"],
    ["authorized", "captured", "applied"],
    ["failed", "captured", "applied"],
    ["captured", "captured", "duplicate"],
    ["refunded", "captured", "duplicate"],
    ["created", "authorized", "applied"],
    ["authorized", "authorized", "duplicate"],
    ["captured", "authorized", "stale"],
    ["created", "failed", "applied"],
    ["failed", "failed", "duplicate"],
    ["captured", "failed", "stale"],
    ["partially_refunded", "failed", "stale"],
  ] as const)("%s + %s → %s", (current, update, outcome) => {
    expect(paymentTransition(current, update)).toBe(outcome)
  })
})

describe("payment validation", () => {
  it("accepts well-formed checkout results only", () => {
    const valid = {
      contributionId: "6f1c2d3e-0000-4000-8000-000000000001",
      token: "a".repeat(43),
      orderId: "order_9A33XWu170gUtm",
      paymentId: "pay_29QQoUBi66xm2f",
      signature: "f".repeat(64),
    }
    expect(checkoutVerificationSchema.safeParse(valid).success).toBe(true)
    expect(
      checkoutVerificationSchema.safeParse({ ...valid, orderId: "order_<script>" }).success
    ).toBe(false)
    expect(checkoutVerificationSchema.safeParse({ ...valid, token: "short" }).success).toBe(false)
    expect(checkoutVerificationSchema.safeParse({ ...valid, signature: "zz" }).success).toBe(false)
  })

  it("strips payer details from stored webhook payloads", () => {
    const redacted = redactPayload({
      payload: { payment: payment({ card: { last4: "1111" }, vpa: "guest@upi" }) },
    }) as {
      payload: { payment: { entity: Record<string, unknown> } }
    }
    const entity = redacted.payload.payment.entity
    expect(entity.email).toBe("[redacted]")
    expect(entity.contact).toBe("[redacted]")
    expect(entity.card).toBe("[redacted]")
    expect(entity.vpa).toBe("[redacted]")
    expect(entity.id).toBe("pay_29QQoUBi66xm2f")
    expect(entity.amount).toBe(501000)
  })
})

describe("simulated provider", () => {
  it("refuses to run in production", () => {
    expect(() => new TestPaymentProvider("production")).toThrow(/production/)
  })

  it("simulates provider-shaped outcomes in development", async () => {
    const simulator = new TestPaymentProvider("development")
    const { orderId } = await simulator.createOrder()
    expect(orderId).toMatch(/^test_order_/)
    const event = simulator.simulateEvent(orderId, 501000, "captured")
    expect(event).toMatchObject({
      kind: "payment",
      status: "captured",
      payment: { orderId, amount: 501000 },
    })
    expect(event.eventId).not.toBe(simulator.simulateEvent(orderId, 501000, "captured").eventId)
    expect(simulator.verifyWebhookSignature()).toBe(false)
    expect(simulator.isTestMode).toBe(true)
  })
})
