// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeDb, USER_ID, WEDDING_ID } from "../helpers/fake-supabase"
import { escapeHtml, renderEmailHtml, renderEmailText } from "@/lib/email/layout"
import * as templates from "@/lib/email/templates"

let fake = createFakeDb()
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => fake.db }))

const emailConfigured = vi.fn(() => true)
const sendEmail = vi.fn(async () => ({ id: "msg_1" }))
vi.mock("@/lib/email/resend", () => ({
  isEmailConfigured: () => emailConfigured(),
  sendEmail: (...args: unknown[]) => sendEmail(...(args as [])),
  EmailSendError: class EmailSendError extends Error {
    code = "provider_error"
  },
}))

const notifications = await import("@/features/notifications/service")

const CONTRIBUTION = "6f1c2d3e-0000-4000-8000-000000000001"

function contributionDb(claim: string | null = "delivery-1") {
  return createFakeDb({
    rpc: (name) => (name === "claim_email_delivery" ? { data: claim } : { data: null }),
    from: (query) => {
      if (query.table === "contributions" && query.columns?.includes("wishlist_items(")) {
        return {
          data: {
            id: CONTRIBUTION,
            guest_name: "Ananya <b>Iyer</b>",
            guest_email: "ananya@example.com",
            amount: 501000,
            fee_amount: 12600,
            refunded_amount: 0,
            message: "Eat all the laksa <script>alert(1)</script>",
            is_anonymous: false,
            is_test: true,
            wishlist_item_id: "item-1",
            wedding_id: WEDDING_ID,
            wishlist_items: {
              title: "Singapore Honeymoon",
              item_type: "cash",
              target_amount: 15000000,
              product_price: null,
            },
            weddings: { slug: "rahul-priya", partner_one_name: "Rahul", partner_two_name: "Priya" },
          },
        }
      }
      if (query.table === "contributions") return { data: [{ amount: 501000, refunded_amount: 0 }] }
      if (query.table === "wedding_members") {
        return {
          data: [
            {
              user_id: USER_ID,
              profiles: { email: "rahul@example.com", full_name: "Rahul Sharma", status: "active" },
            },
          ],
        }
      }
      return { data: null }
    },
  })
}

beforeEach(() => {
  fake = contributionDb()
  emailConfigured.mockReturnValue(true)
  sendEmail.mockClear()
  sendEmail.mockResolvedValue({ id: "msg_1" })
})
afterEach(() => vi.clearAllMocks())

describe("email layout", () => {
  it("escapes everything a guest or couple typed", () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe(
      "&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;"
    )
    const content = templates.contributionReceiptEmail({
      guestName: "<b>Ananya</b>",
      coupleNames: "Rahul & Priya",
      itemTitle: "Honeymoon",
      amount: "₹5,010",
      message: "<script>alert(1)</script>",
      isAnonymous: true,
      isTest: true,
      weddingUrl: "https://everafter.in/w/rahul-priya",
      receiptUrl: "https://everafter.in/checkout/success?contribution=1&token=t",
    })
    const html = renderEmailHtml(content, "https://everafter.in")
    expect(html).not.toContain("<script>alert")
    expect(html).not.toContain("<b>Ananya</b>")
    expect(html).toContain("&lt;script&gt;")
    expect(html).toContain("no real money was charged")
    const text = renderEmailText(content, "https://everafter.in")
    expect(text).toContain("View your receipt: https://everafter.in/checkout/success")
  })

  it("labels guest-confirmed purchases as unverified", () => {
    const content = templates.giftPurchasedEmail({
      recipientName: "Rahul",
      guestName: "Farah",
      giftTitle: "Coffee Machine",
      dashboardUrl: "u",
    })
    expect(renderEmailText(content, "https://everafter.in")).toMatch(/isn't verified/)
  })
})

describe("notifyContributionPaid", () => {
  it("emails the guest a receipt and the couple a notification, and adds in-app notifications once", async () => {
    await notifications.notifyContributionPaid(CONTRIBUTION)

    const claims = fake.rpcCalls
      .filter((call) => call.name === "claim_email_delivery")
      .map((call) => call.args)
    expect(claims).toEqual([
      {
        p_template: "contribution-receipt",
        p_dedupe_key: `contribution:${CONTRIBUTION}`,
        p_recipient: "ananya@example.com",
        p_wedding_id: WEDDING_ID,
      },
      {
        p_template: "contribution-received",
        p_dedupe_key: `contribution:${CONTRIBUTION}:member:${USER_ID}`,
        p_recipient: "rahul@example.com",
        p_wedding_id: WEDDING_ID,
      },
    ])
    expect(sendEmail).toHaveBeenCalledTimes(2)
    const receipt = sendEmail.mock.calls[0] as unknown as [
      { html: string; idempotencyKey: string; to: string },
    ]
    expect(receipt[0].to).toBe("ananya@example.com")
    expect(receipt[0].idempotencyKey).toBe("delivery-1")
    expect(receipt[0].html).not.toContain("<script>")
    // The guest's receipt shows the convenience fee and total; the couple's email shows only the gift.
    expect(receipt[0].html).toContain("Convenience fee")
    expect(receipt[0].html).toContain("₹126")
    expect(receipt[0].html).toContain("₹5,136")
    const couple = sendEmail.mock.calls[1] as unknown as [{ html: string }]
    expect(couple[0].html).toContain("₹5,010")
    expect(couple[0].html).not.toContain("Convenience fee")
    expect(couple[0].html).not.toContain("₹5,136")

    const inApp = fake.queries.find((query) => query.table === "notifications")
    expect(inApp?.op).toBe("upsert")
    expect(inApp?.options).toEqual({
      onConflict: "recipient_id,dedupe_key",
      ignoreDuplicates: true,
    })
    expect(inApp?.payload).toEqual([
      expect.objectContaining({
        recipient_id: USER_ID,
        type: "contribution_received",
        dedupe_key: `contribution:${CONTRIBUTION}`,
      }),
    ])
  })

  it("sends nothing when the delivery was already claimed (duplicate webhook)", async () => {
    fake = contributionDb(null)
    await notifications.notifyContributionPaid(CONTRIBUTION)
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it("records 'skipped' instead of failing when email isn't configured", async () => {
    emailConfigured.mockReturnValue(false)
    await notifications.notifyContributionPaid(CONTRIBUTION)
    expect(sendEmail).not.toHaveBeenCalled()
    const finished = fake.rpcCalls.filter((call) => call.name === "finish_email_delivery")
    expect(finished[0].args).toMatchObject({ p_status: "skipped" })
  })

  it("records a failed send without throwing", async () => {
    sendEmail.mockRejectedValue(new Error("Resend is down"))
    await expect(notifications.notifyContributionPaid(CONTRIBUTION)).resolves.toBeUndefined()
    const finished = fake.rpcCalls.filter((call) => call.name === "finish_email_delivery")
    expect(
      finished.every((call) => (call.args as { p_status: string }).p_status === "failed")
    ).toBe(true)
  })
})

describe("guest links in emails", () => {
  it("builds receipt and reservation links from derived tokens", () => {
    expect(notifications.receiptUrl(CONTRIBUTION)).toMatch(
      new RegExp(`/checkout/success\\?contribution=${CONTRIBUTION}&token=[A-Za-z0-9_-]{43}$`)
    )
    expect(notifications.reservationUrl(CONTRIBUTION)).toMatch(/\/reservation\/[A-Za-z0-9_-]{43}$/)
  })
})
