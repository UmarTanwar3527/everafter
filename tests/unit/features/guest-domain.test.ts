// @vitest-environment node
import { describe, expect, it } from "vitest"

import { guestItemState } from "@/components/wedding/guest-item-actions"
import { formatFeePercent, guestFee, percentToBps } from "@/features/contributions/fees"
import { startContributionSchema } from "@/features/contributions/schemas"
import { reportSchema } from "@/features/reports/schemas"
import { reserveSchema } from "@/features/reservations/schemas"
import type { PublicWishlistItem } from "@/features/weddings/public-view"
import { weddingJsonLd } from "@/features/weddings/structured-data"
import { amountBand, clientEventSchema } from "@/lib/analytics/events"
import { scrubEvent, scrubUrl } from "@/lib/monitoring/scrub"
import { clientIp } from "@/lib/security/client-ip"
import { deriveGuestToken, hashToken, isWellFormedToken, safeEqual } from "@/lib/security/tokens"
import {
  containsPattern,
  flagParam,
  oneOf,
  pageParam,
  queryString,
  textParam,
} from "@/lib/search-params"

const ID = "6f1c2d3e-0000-4000-8000-000000000001"

describe("guest link tokens", () => {
  it("are 256-bit, URL-safe and derived per purpose, record and secret", () => {
    const token = deriveGuestToken("contribution", ID, "s".repeat(40))
    expect(isWellFormedToken(token)).toBe(true)
    expect(deriveGuestToken("contribution", ID, "s".repeat(40))).toBe(token)
    expect(deriveGuestToken("reservation", ID, "s".repeat(40))).not.toBe(token)
    expect(deriveGuestToken("contribution", ID.replace("1", "2"), "s".repeat(40))).not.toBe(token)
    expect(deriveGuestToken("contribution", ID, "t".repeat(40))).not.toBe(token)
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/)
  })

  it("rejects malformed tokens and compares in constant time", () => {
    expect(isWellFormedToken("short")).toBe(false)
    expect(isWellFormedToken(`${"a".repeat(42)}!`)).toBe(false)
    expect(safeEqual("abc", "abc")).toBe(true)
    expect(safeEqual("abc", "abd")).toBe(false)
    expect(safeEqual("abc", "abcd")).toBe(false)
  })
})

describe("client IP for rate limits", () => {
  it("uses the first forwarded address and strips anything unexpected", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe(
      "203.0.113.7"
    )
    expect(clientIp(new Headers({ "x-real-ip": "2001:db8::1" }))).toBe("2001:db8::1")
    expect(clientIp(new Headers({ "x-forwarded-for": "<script>" }))).toBe("c")
    expect(clientIp(new Headers())).toBe("unknown")
  })
})

describe("guest contribution input", () => {
  const valid = {
    itemId: ID,
    amount: "5,001",
    guestName: "  Ananya Iyer ",
    guestEmail: "Ananya@Example.COM",
    message: "  Congratulations!  ",
    isAnonymous: true,
  }

  it("parses rupees to paise and normalises details", () => {
    expect(startContributionSchema.parse(valid)).toEqual({
      itemId: ID,
      amount: 500_100,
      guestName: "Ananya Iyer",
      guestEmail: "ananya@example.com",
      message: "Congratulations!",
      isAnonymous: true,
      website: "",
    })
  })

  it.each([
    [{ amount: "12.50" }, "amount"],
    [{ amount: "" }, "amount"],
    [{ guestEmail: "not-an-email" }, "guestEmail"],
    [{ guestName: "A" }, "guestName"],
    [{ message: "x".repeat(501) }, "message"],
    [{ itemId: "nope" }, "itemId"],
  ])("rejects %j", (override, field) => {
    const result = startContributionSchema.safeParse({ ...valid, ...override })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].path[0]).toBe(field)
  })

  it("keeps the honeypot so the server can drop bot submissions", () => {
    expect(startContributionSchema.parse({ ...valid, website: "spam.example" }).website).toBe(
      "spam.example"
    )
  })
})

describe("reservation and report input", () => {
  it("validates guest details for a reservation", () => {
    expect(
      reserveSchema.parse({ itemId: ID, guestName: "Farah", guestEmail: "F@Example.com" })
    ).toEqual({
      itemId: ID,
      guestName: "Farah",
      guestEmail: "f@example.com",
      website: "",
    })
    expect(reserveSchema.safeParse({ itemId: ID, guestName: "", guestEmail: "x" }).success).toBe(
      false
    )
  })

  it("requires a reason and some detail for reports; email optional", () => {
    expect(
      reportSchema.safeParse({
        slug: "rahul-priya",
        reason: "fraud",
        description: "Asking guests for money elsewhere",
      }).success
    ).toBe(true)
    expect(
      reportSchema.safeParse({ slug: "rahul-priya", reason: "fraud", description: "short" }).success
    ).toBe(false)
    expect(
      reportSchema.safeParse({
        slug: "rahul-priya",
        reason: "nonsense",
        description: "x".repeat(20),
      }).success
    ).toBe(false)
    expect(
      reportSchema.safeParse({
        slug: "rahul-priya",
        reason: "spam",
        description: "x".repeat(20),
        email: "bad",
      }).success
    ).toBe(false)
  })
})

describe("what guests can do with an item", () => {
  const dream: PublicWishlistItem = {
    id: ID,
    itemType: "cash",
    title: "Singapore Honeymoon",
    description: null,
    categoryName: null,
    imageUrl: null,
    targetAmount: 15_000_000,
    productPrice: null,
    externalUrl: null,
    suggestedAmounts: [],
    allowContributions: true,
    allowOverfunding: false,
    allowReservation: false,
    status: "active",
    raisedAmount: null,
    fundedPercent: 15,
    contributorCount: null,
    availability: null,
  }
  const gift: PublicWishlistItem = {
    ...dream,
    itemType: "physical",
    targetAmount: null,
    productPrice: 1_899_900,
    allowContributions: false,
    allowReservation: true,
    fundedPercent: null,
    availability: "available",
  }

  it("lets guests contribute to open dreams only while payments are on", () => {
    expect(guestItemState(dream, true)).toEqual({
      canContribute: true,
      canReserve: false,
      note: null,
    })
    expect(guestItemState(dream, false).note).toBe("Contributions open soon")
    expect(guestItemState({ ...dream, fundedPercent: 100 }, true).note).toMatch(/Fully funded/)
    expect(
      guestItemState({ ...dream, fundedPercent: 100, allowOverfunding: true }, true).canContribute
    ).toBe(true)
    expect(guestItemState({ ...dream, allowContributions: false }, true).canContribute).toBe(false)
    expect(guestItemState({ ...dream, status: "completed" }, true).canContribute).toBe(false)
  })

  it("lets guests reserve available gifts, and contribute when the couple allows it", () => {
    expect(guestItemState(gift, false)).toEqual({
      canContribute: false,
      canReserve: true,
      note: null,
    })
    expect(guestItemState({ ...gift, availability: "reserved" }, true).note).toBe(
      "Reserved by a guest"
    )
    expect(guestItemState({ ...gift, availability: "purchased" }, true).note).toBe(
      "Already bought by a guest"
    )
    expect(guestItemState({ ...gift, allowContributions: true, fundedPercent: 10 }, true)).toEqual({
      canContribute: true,
      canReserve: true,
      note: null,
    })
  })
})

describe("structured data", () => {
  it("escapes user text so it can't break out of the script tag", () => {
    const json = weddingJsonLd({
      id: ID,
      slug: "rahul-priya",
      title: "</script><script>alert(1)</script>",
      partnerOneName: "Rahul",
      partnerTwoName: "Priya",
      coverImage: null,
      profileImage: null,
      story: null,
      welcomeMessage: null,
      weddingDate: "2027-02-20",
      venue: null,
      city: "Jaipur",
      showContributorNames: true,
      showContributionAmounts: true,
      showGuestMessages: true,
      allowAnonymous: true,
      allowSearchIndexing: true,
      minContribution: 10_100,
      maxContribution: 50_000_000,
    })
    expect(json).not.toContain("</script>")
    expect(JSON.parse(json)).toMatchObject({
      "@type": "Event",
      startDate: "2027-02-20",
      location: { name: "Jaipur" },
    })
  })
})

describe("error monitoring privacy", () => {
  it("removes guest link tokens and emails from URLs", () => {
    expect(scrubUrl("https://x.in/checkout/success?contribution=1&token=abcDEF123_-xyz")).toBe(
      "https://x.in/checkout/success?contribution=1&token=[redacted]"
    )
    expect(scrubUrl(`/reservation/${"a".repeat(43)}?new=1`)).toBe("/reservation/[redacted]?new=1")
    expect(scrubUrl("failed for guest@example.com")).toBe("failed for [email]")
  })

  it("drops cookies, bodies, sensitive headers and user data from events", () => {
    const event = scrubEvent({
      request: {
        url: "https://x.in/checkout/pending?token=secret",
        cookies: { sb: "x" },
        data: { guestEmail: "a@b.co" },
        headers: { cookie: "x", "x-razorpay-signature": "s", "user-agent": "UA" },
      },
      user: { email: "a@b.co" },
    })
    expect(event).toEqual({
      request: {
        url: "https://x.in/checkout/pending?token=[redacted]",
        headers: { "user-agent": "UA" },
      },
    })
  })
})

describe("analytics", () => {
  it("accepts only allow-listed events and properties", () => {
    const parsed = clientEventSchema.parse({
      event: "wedding_page_viewed",
      sessionId: "abcdef12345",
      properties: { wedding_id: ID, guest_email: "a@b.co" },
    })
    expect(parsed.properties).toEqual({ wedding_id: ID })
    expect(
      clientEventSchema.safeParse({ event: "contribution_completed", sessionId: "abcdef12345" })
        .success
    ).toBe(false)
  })

  it("reports amounts only as bands", () => {
    expect(amountBand(50_100)).toBe("under_1k")
    expect(amountBand(500_100)).toBe("5k_25k")
    expect(amountBand(50_000_000)).toBe("over_1l")
  })
})

describe("admin search parameters", () => {
  it("reads values defensively", () => {
    const params = { q: ["  rahul  ", "x"], page: "-3", status: "paid", test: "1" }
    expect(textParam(params, "q")).toBe("rahul")
    expect(pageParam(params)).toBe(1)
    expect(pageParam({ page: "4" })).toBe(4)
    expect(oneOf(params, "status", ["paid", "failed"] as const)).toBe("paid")
    expect(oneOf({ status: "drop table" }, "status", ["paid"] as const)).toBeNull()
    expect(flagParam(params, "test")).toBe(true)
    expect(queryString({ q: "a b", status: null, test: true, page: 2 })).toBe(
      "?q=a+b&test=1&page=2"
    )
    expect(queryString({})).toBe("")
  })

  it("matches search text literally inside a contains pattern", () => {
    expect(containsPattern("ananya@")).toBe("%ananya@%")
    expect(containsPattern("100%_off\\")).toBe("%100\\%\\_off\\\\%")
    expect(containsPattern("a*b")).toBe("%a_b%")
  })
})

describe("guest convenience fee", () => {
  it("is a percentage of the gift, rounded up to a whole rupee", () => {
    expect(guestFee(50_100, 250)).toBe(1_300) // ₹501 × 2.5% = ₹12.53 → ₹13
    expect(guestFee(100_000, 250)).toBe(2_500) // exactly ₹25 stays ₹25
    expect(guestFee(501_000, 300)).toBe(15_100) // ₹150.30 → ₹151
    expect(guestFee(50_000_000, 250)).toBe(1_250_000)
  })

  it("covers Razorpay's standard 2% + 18% GST, which is charged on the whole payment", () => {
    for (const gift of [10_100, 50_100, 500_100, 50_000_000]) {
      const total = gift + guestFee(gift, percentToBps(2.5))
      expect(total - total * 0.0236).toBeGreaterThanOrEqual(gift)
    }
  })

  it("is zero when turned off or for invalid input, and capped at 10%", () => {
    expect(guestFee(50_100, 0)).toBe(0)
    expect(guestFee(0, 250)).toBe(0)
    expect(guestFee(12.5, 250)).toBe(0)
    expect(guestFee(100_000, 5_000)).toBe(10_000)
  })

  it("formats the rate for guests", () => {
    expect(formatFeePercent(percentToBps(2.5))).toBe("2.5%")
    expect(formatFeePercent(percentToBps(3))).toBe("3%")
    expect(formatFeePercent(percentToBps(2.36))).toBe("2.36%")
  })
})
