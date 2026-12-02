import { expect, test } from "@playwright/test"

/**
 * Phases 4–8 checks that run without a Supabase project or payment provider: guest pages fail closed
 * (not found, never an error page or a fake success), the admin area is protected, API endpoints
 * validate input and refuse when unconfigured, and security headers are present.
 * Full guest journeys need a live project (see MANUAL_SETUP.md); their logic is covered by database,
 * unit and component tests.
 */

const ITEM = "c0000000-0000-4000-8000-000000000001"
const TOKEN = "a".repeat(43)

test.describe("guest pages without data", () => {
  for (const path of [
    `/contribute/${ITEM}`,
    "/contribute/not-a-uuid",
    `/reserve/${ITEM}`,
    `/reservation/${TOKEN}`,
    `/checkout/success?contribution=${ITEM}&token=${TOKEN}`,
    `/checkout/pending?contribution=${ITEM}&token=${TOKEN}`,
    `/checkout/failed?contribution=${ITEM}&token=${TOKEN}`,
    "/checkout/success",
    "/checkout/simulate",
    `/w/rahul-priya-demo/dream/${ITEM}`,
    "/w/rahul-priya-demo/report",
  ]) {
    test(`${path} shows not-found and is never indexed`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByRole("heading", { level: 1 })).toContainText(
        /couldn.t find|not found/i
      )
      const robots = await page
        .locator('meta[name="robots"]')
        .evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content") ?? ""))
      expect(robots.length).toBeGreaterThan(0)
      // Several layers may emit a robots tag; every one of them must say noindex.
      for (const content of robots) expect(content).toMatch(/noindex/)
    })
  }
})

test.describe("admin area", () => {
  for (const path of [
    "/admin",
    "/admin/users",
    "/admin/weddings",
    "/admin/payments",
    "/admin/contributions",
    "/admin/gifts",
    "/admin/reports",
    "/admin/categories",
    "/admin/activity",
  ]) {
    test(`${path} requires signing in`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveURL(/\/login/)
    })
  }

  test("admin JSON endpoints refuse anonymous callers", async ({ request }) => {
    for (const path of [
      "/api/admin/overview",
      "/api/admin/payments",
      "/api/admin/weddings",
      "/api/admin/users",
    ]) {
      const response = await request.get(path)
      expect(response.status(), path).toBe(401)
      expect(await response.json()).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } })
    }
  })
})

test.describe("API endpoints", () => {
  test("contribution and reservation endpoints validate input", async ({ request }) => {
    const notJson = await request.post("/api/contributions", {
      data: "amount=5",
      headers: { "content-type": "text/plain" },
    })
    expect(notJson.status()).toBe(400)

    const invalid = await request.post("/api/contributions", {
      data: { itemId: "x", amount: "abc" },
    })
    expect(invalid.status()).toBe(400)
    const body = await invalid.json()
    expect(body).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(Object.keys(body.error.fields)).toEqual(
      expect.arrayContaining(["itemId", "amount", "guestName", "guestEmail"])
    )

    const reservation = await request.post("/api/reservations", { data: { itemId: ITEM } })
    expect(reservation.status()).toBe(400)

    const verify = await request.post("/api/payments/verify", { data: { orderId: "order_x" } })
    expect(verify.status()).toBe(400)
  })

  test("status and lookups never leak anything for unknown ids", async ({ request }) => {
    expect((await request.get("/api/contributions/not-a-uuid/status")).status()).toBe(404)
    expect((await request.get("/api/wishlist/not-a-uuid")).status()).toBe(404)
    expect((await request.get("/api/weddings/rahul-priya-demo")).status()).toBe(404)
    expect((await request.get(`/api/reservations/${TOKEN}`)).status()).toBe(404)
  })

  test("webhooks and scheduled jobs refuse to run unconfigured", async ({ request }) => {
    const webhook = await request.post("/api/webhooks/razorpay", {
      data: { event: "payment.captured" },
      headers: { "x-razorpay-signature": "0".repeat(64) },
    })
    expect(webhook.status()).toBe(503)
    expect((await request.get("/api/cron/maintenance")).status()).toBe(503)
  })

  test("the analytics beacon accepts anything quietly", async ({ request }) => {
    expect((await request.post("/api/analytics", { data: "garbage" })).status()).toBe(204)
  })
})

test.describe("security headers", () => {
  test("pages carry a content security policy and anti-framing headers", async ({ request }) => {
    const response = await request.get("/")
    const csp = response.headers()["content-security-policy"]
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("https://*.razorpay.com")
    expect(response.headers()["x-frame-options"]).toBe("DENY")
    expect(response.headers()["x-content-type-options"]).toBe("nosniff")
  })

  test("robots.txt keeps private flows out of search engines", async ({ request }) => {
    const text = await (await request.get("/robots.txt")).text()
    for (const path of ["/admin", "/checkout", "/contribute", "/reserve", "/reservation"]) {
      expect(text).toContain(`Disallow: ${path}`)
    }
  })
})
