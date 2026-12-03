// @vitest-environment node
import { createHash, createHmac } from "node:crypto"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeDb } from "../helpers/fake-supabase"
import { RazorpayProvider } from "@/lib/payments/razorpay-provider"
import { TestPaymentProvider } from "@/lib/payments/test-provider"
import type { PaymentProvider } from "@/lib/payments/payment-provider"
import { deriveGuestToken } from "@/lib/security/tokens"

let fake = createFakeDb()
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => fake.db }))

const secrets = { keyId: "rzp_test_abcdef123456", keySecret: "ks", webhookSecret: "ws" }
let provider: PaymentProvider | null = null
let feeBps = 0
vi.mock("@/lib/payments/config", () => ({
  getGuestFeeBps: () => feeBps,
  getPaymentProvider: () => provider,
  getWebhookProvider: () => new RazorpayProvider(secrets),
}))

const service = await import("@/lib/payments/payment-service")
const { handleRazorpayWebhook } = await import("@/lib/payments/webhook-handler")

const ITEM = "c0000000-0000-4000-8000-000000000005"
const CONTRIBUTION = "6f1c2d3e-0000-4000-8000-000000000001"
const WEDDING = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const sha = (value: string) => createHash("sha256").update(value).digest("hex")

const input = {
  itemId: ITEM,
  amount: 501_000,
  guestName: "Ananya",
  guestEmail: "ananya@example.com",
  message: "",
  isAnonymous: false,
  website: "",
}

function razorpayStub(overrides: Partial<PaymentProvider> = {}): PaymentProvider {
  const real = new RazorpayProvider(secrets)
  return Object.assign(real, {
    createOrder: vi.fn(async () => ({ orderId: "order_9A33XWu170gUtm" })),
    fetchPayment: vi.fn(),
    ...overrides,
  })
}

const receiptRow = (overrides: Record<string, unknown> = {}) => ({
  id: CONTRIBUTION,
  status: "pending",
  amount: 501000,
  fee_amount: 0,
  refunded_amount: 0,
  guest_name: "Ananya",
  message: null,
  is_anonymous: false,
  is_test: true,
  expires_at: new Date(Date.now() + 600_000).toISOString(),
  paid_at: null,
  created_at: new Date().toISOString(),
  item_id: ITEM,
  item_title: "Dream Vacation",
  item_type: "cash",
  wedding_slug: "rahul-priya",
  partner_one_name: "Rahul",
  partner_two_name: "Priya",
  provider: "razorpay",
  provider_order_id: "order_9A33XWu170gUtm",
  payment_status: "created",
  failure_reason: null,
  ...overrides,
})

beforeEach(() => {
  fake = createFakeDb()
  provider = razorpayStub()
  feeBps = 0
})

describe("startCheckout", () => {
  it("charges the gift plus the guest's convenience fee, computed on the server", async () => {
    feeBps = 250
    const createOrder = vi.fn(async () => ({ orderId: "order_9A33XWu170gUtm" }))
    provider = razorpayStub({ createOrder })
    fake = createFakeDb({
      rpc: (name) =>
        name === "create_pending_contribution"
          ? {
              data: {
                outcome: "created",
                contribution_id: null,
                wedding_id: WEDDING,
                expires_at: "x",
                min_amount: 10100,
                max_amount: 900000,
              },
            }
          : { data: "payment-id" },
    })
    const result = await service.startCheckout(input, "Dream Vacation")
    if (!result.ok) throw new Error(result.error.message)
    // ₹5,010 at 2.5% = ₹125.25 → ₹126; the order is for ₹5,136, the couple's gift stays ₹5,010.
    expect(fake.rpcCalls[0].args).toMatchObject({ p_amount: 501_000, p_fee_amount: 12_600 })
    expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({ amount: 513_600 }))
    expect(result.data.amount).toBe(513_600)
    expect(result.data.checkout).toMatchObject({ kind: "razorpay", amount: 513_600 })
  })

  it("is unavailable when payments are switched off", async () => {
    provider = null
    const result = await service.startCheckout(input, "Dream Vacation")
    expect(result).toMatchObject({ ok: false, error: { code: "SERVICE_UNAVAILABLE" } })
    expect(fake.rpcCalls).toHaveLength(0)
  })

  it("creates a pending contribution, a provider order, and a safe checkout session", async () => {
    fake = createFakeDb({
      rpc: (name) =>
        name === "create_pending_contribution"
          ? {
              data: {
                outcome: "created",
                contribution_id: null,
                wedding_id: WEDDING,
                expires_at: "x",
                min_amount: 10100,
                max_amount: 900000,
              },
            }
          : { data: "payment-id" },
    })
    const result = await service.startCheckout(input, "Dream Vacation")
    if (!result.ok) throw new Error(result.error.message)
    const session = result.data
    expect(session.token).toBe(deriveGuestToken("contribution", session.contributionId))
    expect(session.checkout).toEqual({
      kind: "razorpay",
      keyId: secrets.keyId,
      orderId: "order_9A33XWu170gUtm",
      amount: 501000,
      currency: "INR",
      description: "Dream Vacation",
      prefill: { name: "Ananya", email: "ananya@example.com" },
    })
    expect(JSON.stringify(session)).not.toContain(secrets.keySecret)

    const [create, attach] = fake.rpcCalls
    expect(create.args).toMatchObject({
      p_contribution_id: session.contributionId,
      p_item_id: ITEM,
      p_amount: 501000,
      p_message: null,
      p_access_token_hash: sha(session.token),
      p_is_test: true,
    })
    expect(attach).toEqual({
      name: "attach_payment_order",
      args: {
        p_contribution_id: session.contributionId,
        p_provider: "razorpay",
        p_order_id: "order_9A33XWu170gUtm",
        p_is_test: true,
      },
    })
  })

  it("explains what remains when a contribution would overfund a dream", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "would_overfund",
          contribution_id: null,
          wedding_id: WEDDING,
          expires_at: null,
          min_amount: 10100,
          max_amount: 1200000,
        },
      }),
    })
    const result = await service.startCheckout(input, "Dream Vacation")
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "CONFLICT",
        fields: { amount: ["You can contribute up to ₹12,000 towards this dream right now."] },
      },
    })
  })

  it("leaves the contribution to expire if the provider can't create an order", async () => {
    provider = razorpayStub({ createOrder: vi.fn(async () => Promise.reject(new Error("down"))) })
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "created",
          contribution_id: null,
          wedding_id: WEDDING,
          expires_at: "x",
          min_amount: 1,
          max_amount: 2,
        },
      }),
    })
    const result = await service.startCheckout(input, "Dream Vacation")
    expect(result).toMatchObject({ ok: false, error: { code: "SERVICE_UNAVAILABLE" } })
    expect(fake.rpcCalls.map((call) => call.name)).toEqual(["create_pending_contribution"])
  })

  it("sends simulated checkouts to the development simulator", async () => {
    provider = new TestPaymentProvider("development")
    fake = createFakeDb({
      rpc: (name) =>
        name === "create_pending_contribution"
          ? {
              data: {
                outcome: "created",
                contribution_id: null,
                wedding_id: WEDDING,
                expires_at: "x",
                min_amount: 1,
                max_amount: 2,
              },
            }
          : { data: "payment" },
    })
    const result = await service.startCheckout(input, "Dream Vacation")
    if (!result.ok) throw new Error(result.error.message)
    expect(result.data.checkout).toEqual({
      kind: "simulated",
      url: `/checkout/simulate?contribution=${result.data.contributionId}&token=${result.data.token}`,
    })
  })
})

describe("applyProviderEvent", () => {
  const event = (status: "captured" | "failed") => ({
    kind: "payment" as const,
    eventId: "evt_1",
    eventType: `payment.${status}`,
    status,
    payment: {
      paymentId: "pay_1",
      orderId: "order_1",
      amount: 501000,
      currency: "INR",
      status,
      method: "upi",
      failureReason: null,
    },
  })

  it("turns a first capture into a single 'paid' effect", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "applied",
          contribution_id: CONTRIBUTION,
          wedding_id: WEDDING,
          contribution_status: "paid",
          newly_paid: true,
          flagged_reason: null,
        },
      }),
    })
    const result = await service.applyProviderEvent("razorpay", event("captured"), "webhook")
    expect(result.effects).toEqual([
      {
        kind: "paid",
        contributionId: CONTRIBUTION,
        weddingId: WEDDING,
        amount: 501000,
        isTest: true,
        flagged: null,
      },
    ])
    expect(fake.rpcCalls[0].args).toMatchObject({
      p_status: "captured",
      p_source: "webhook",
      p_event_id: "evt_1",
      p_amount: 501000,
    })
  })

  it("produces no effects for duplicates", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "duplicate",
          contribution_id: CONTRIBUTION,
          wedding_id: WEDDING,
          contribution_status: "paid",
          newly_paid: false,
          flagged_reason: null,
        },
      }),
    })
    expect(
      (await service.applyProviderEvent("razorpay", event("captured"), "webhook")).effects
    ).toEqual([])
  })

  it("reports failures", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "applied",
          contribution_id: CONTRIBUTION,
          wedding_id: WEDDING,
          contribution_status: "failed",
          newly_paid: false,
          flagged_reason: null,
        },
      }),
    })
    expect(
      (await service.applyProviderEvent("razorpay", event("failed"), "webhook")).effects
    ).toEqual([{ kind: "failed", contributionId: CONTRIBUTION, weddingId: WEDDING }])
  })

  it("records processed refunds", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "applied",
          contribution_id: CONTRIBUTION,
          wedding_id: WEDDING,
          refund_id: "r1",
          refunded_total: 1000,
          contribution_status: "partially_refunded",
        },
      }),
    })
    const result = await service.applyProviderEvent(
      "razorpay",
      {
        kind: "refund",
        eventId: "e",
        eventType: "refund.processed",
        refund: { refundId: "rfnd_1", paymentId: "pay_1", amount: 1000, status: "processed" },
      },
      "webhook"
    )
    expect(result.effects).toEqual([
      {
        kind: "refunded",
        contributionId: CONTRIBUTION,
        weddingId: WEDDING,
        refundId: "r1",
        amount: 1000,
      },
    ])
    expect(fake.rpcCalls[0].args).toMatchObject({ p_reason: null, p_initiated_by: null })
  })
})

describe("verifyCheckout", () => {
  const token = deriveGuestToken("contribution", CONTRIBUTION)
  const signed = {
    contributionId: CONTRIBUTION,
    token,
    orderId: "order_9A33XWu170gUtm",
    paymentId: "pay_29QQoUBi66xm2f",
    signature: createHmac("sha256", secrets.keySecret)
      .update("order_9A33XWu170gUtm|pay_29QQoUBi66xm2f")
      .digest("hex"),
  }

  it("never touches the database with a forged token", async () => {
    const result = await service.verifyCheckout({ ...signed, token: "x".repeat(43) })
    expect(result).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
    expect(fake.rpcCalls).toHaveLength(0)
  })

  it("rejects a bad signature", async () => {
    fake = createFakeDb({ rpc: () => ({ data: receiptRow() }) })
    const result = await service.verifyCheckout({ ...signed, signature: "0".repeat(64) })
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
    expect(fake.rpcCalls.map((call) => call.name)).toEqual(["get_contribution_receipt"])
  })

  it("confirms the payment with the provider before recording it", async () => {
    const fetchPayment = vi.fn(async () => ({
      paymentId: "pay_29QQoUBi66xm2f",
      orderId: "order_9A33XWu170gUtm",
      amount: 501000,
      currency: "INR",
      status: "captured" as const,
      method: "upi",
      failureReason: null,
    }))
    provider = razorpayStub({ fetchPayment })
    fake = createFakeDb({
      rpc: (name) =>
        name === "get_contribution_receipt"
          ? { data: receiptRow() }
          : {
              data: {
                outcome: "applied",
                contribution_id: CONTRIBUTION,
                wedding_id: WEDDING,
                contribution_status: "paid",
                newly_paid: true,
                flagged_reason: null,
              },
            },
    })
    const result = await service.verifyCheckout(signed)
    expect(result).toMatchObject({ ok: true, data: { status: "paid" } })
    expect(fetchPayment).toHaveBeenCalledWith("pay_29QQoUBi66xm2f")
    expect(fake.rpcCalls[1].args).toMatchObject({
      p_source: "checkout_verify",
      p_status: "captured",
    })
  })

  it("stays pending (no record) if the provider can't be reached", async () => {
    provider = razorpayStub({
      fetchPayment: vi.fn(async () => Promise.reject(new Error("timeout"))),
    })
    fake = createFakeDb({ rpc: () => ({ data: receiptRow() }) })
    expect(await service.verifyCheckout(signed)).toMatchObject({
      ok: true,
      data: { status: "pending", effects: [] },
    })
    expect(fake.rpcCalls).toHaveLength(1)
  })
})

describe("Razorpay webhook endpoint logic", () => {
  const body = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: "pay_1",
          amount: 501000,
          currency: "INR",
          status: "captured",
          order_id: "order_1",
          email: "g@example.com",
        },
      },
    },
  })
  const headers = (signature: string) =>
    new Headers({ "x-razorpay-signature": signature, "x-razorpay-event-id": "evt_abc" })
  const goodSignature = createHmac("sha256", secrets.webhookSecret).update(body).digest("hex")

  it("rejects forged webhooks before touching the database", async () => {
    const result = await handleRazorpayWebhook(body, headers("0".repeat(64)))
    expect(result.status).toBe(400)
    expect(fake.rpcCalls).toHaveLength(0)
  })

  it("stores the event (without payer details), applies it and reports effects", async () => {
    fake = createFakeDb({
      rpc: (name) => {
        if (name === "record_payment_event")
          return { data: { id: "row-1", is_new: true, status: "received" } }
        if (name === "record_payment_update")
          return {
            data: {
              outcome: "applied",
              contribution_id: CONTRIBUTION,
              wedding_id: WEDDING,
              contribution_status: "paid",
              newly_paid: true,
              flagged_reason: null,
            },
          }
        return { data: null }
      },
    })
    const result = await handleRazorpayWebhook(body, headers(goodSignature))
    expect(result.status).toBe(200)
    expect(result.effects).toHaveLength(1)
    const stored = fake.rpcCalls[0].args as { p_event_id: string; p_payload: unknown }
    expect(stored.p_event_id).toBe("evt_abc")
    expect(JSON.stringify(stored.p_payload)).not.toContain("g@example.com")
    expect(fake.rpcCalls.at(-1)).toEqual({
      name: "finish_payment_event",
      args: { p_id: "row-1", p_status: "processed", p_error: null },
    })
  })

  it("acknowledges duplicates without re-applying them", async () => {
    fake = createFakeDb({
      rpc: () => ({ data: { id: "row-1", is_new: false, status: "processed" } }),
    })
    const result = await handleRazorpayWebhook(body, headers(goodSignature))
    expect(result).toMatchObject({ status: 200, body: { message: "Duplicate event" } })
    expect(fake.rpcCalls.map((call) => call.name)).toEqual(["record_payment_event"])
  })

  it("records unknown orders for review and stops provider retries", async () => {
    fake = createFakeDb({
      rpc: (name) =>
        name === "record_payment_event"
          ? { data: { id: "row-1", is_new: true, status: "received" } }
          : name === "record_payment_update"
            ? {
                data: {
                  outcome: "unknown_order",
                  contribution_id: null,
                  wedding_id: null,
                  contribution_status: null,
                  newly_paid: false,
                  flagged_reason: null,
                },
              }
            : { data: null },
    })
    const result = await handleRazorpayWebhook(body, headers(goodSignature))
    expect(result.status).toBe(200)
    expect(fake.rpcCalls.at(-1)?.args).toMatchObject({
      p_status: "failed",
      p_error: "Not applied: unknown_order",
    })
  })

  it("asks the provider to retry when processing fails", async () => {
    fake = createFakeDb({
      rpc: (name) =>
        name === "record_payment_event"
          ? { data: { id: "row-1", is_new: true, status: "received" } }
          : name === "record_payment_update"
            ? { error: { code: "08006" } }
            : { data: null },
    })
    const result = await handleRazorpayWebhook(body, headers(goodSignature))
    expect(result.status).toBe(500)
    expect(fake.rpcCalls.at(-1)?.args).toMatchObject({ p_status: "failed" })
  })
})
