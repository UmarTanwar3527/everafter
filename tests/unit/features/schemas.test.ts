import { describe, expect, it } from "vitest"

import {
  coupleSchema,
  customiseSchema,
  detailsSchema,
  isValidIsoDate,
  privacySchema,
} from "@/features/weddings/schemas"
import { itemSchema, type ItemFormValues } from "@/features/wishlist/schemas"

const privacy = {
  showDate: true,
  showVenue: true,
  showCity: true,
  showContributorNames: true,
  showContributionAmounts: false,
  showGuestMessages: false,
  allowAnonymous: true,
  allowSearchIndexing: false,
  minContribution: "101",
  maxContribution: "500000",
}

describe("wedding schemas", () => {
  it("requires both names and trims them", () => {
    expect(
      coupleSchema.parse({ partnerOneName: " Rahul ", partnerTwoName: "Priya", profileImage: null })
    ).toEqual({ partnerOneName: "Rahul", partnerTwoName: "Priya", profileImage: null })
    const missing = coupleSchema.safeParse({
      partnerOneName: "",
      partnerTwoName: "  ",
      profileImage: null,
    })
    expect(missing.error?.issues.map((issue) => issue.path[0])).toEqual([
      "partnerOneName",
      "partnerTwoName",
    ])
  })

  it("stores empty optional details as null", () => {
    expect(detailsSchema.parse({ weddingDate: "", city: " ", venue: "", story: "" })).toEqual({
      weddingDate: null,
      city: null,
      venue: null,
      story: null,
    })
  })

  it("rejects impossible or out-of-range dates", () => {
    expect(isValidIsoDate("2027-02-29")).toBe(false)
    expect(isValidIsoDate("2028-02-29")).toBe(true)
    const base = { city: "", venue: "", story: "" }
    expect(detailsSchema.safeParse({ ...base, weddingDate: "2027-02-30" }).success).toBe(false)
    expect(detailsSchema.safeParse({ ...base, weddingDate: "1999-12-31" }).success).toBe(false)
    expect(detailsSchema.parse({ ...base, weddingDate: "2027-02-20" }).weddingDate).toBe(
      "2027-02-20"
    )
  })

  it("enforces the database text limits", () => {
    const tooLong = customiseSchema.safeParse({
      title: "x".repeat(121),
      welcomeMessage: "y".repeat(501),
      coverImage: null,
    })
    expect(tooLong.error?.issues.map((issue) => issue.path[0])).toEqual(["title", "welcomeMessage"])
  })

  it("converts contribution limits to paise and keeps max ≥ min within platform limits", () => {
    expect(privacySchema.parse(privacy)).toMatchObject({
      minContribution: 10_100,
      maxContribution: 50_000_000,
    })
    const inverted = privacySchema.safeParse({
      ...privacy,
      minContribution: "5000",
      maxContribution: "1000",
    })
    expect(inverted.error?.issues[0]).toMatchObject({ path: ["maxContribution"] })
    expect(privacySchema.safeParse({ ...privacy, minContribution: "50" }).success).toBe(false)
    expect(privacySchema.safeParse({ ...privacy, maxContribution: "900000" }).success).toBe(false)
  })
})

const cash: ItemFormValues = {
  itemType: "cash",
  title: " Singapore Honeymoon ",
  description: "",
  categoryId: "",
  imageUrl: null,
  isPublic: true,
  suggestedAmounts: ["5001", "101", "501", "501"],
  targetAmount: "1,50,000",
  allowContributions: true,
  allowOverfunding: false,
  productPrice: "",
  externalUrl: "",
  allowReservation: false,
}

const gift: ItemFormValues = {
  ...cash,
  itemType: "physical",
  title: "Coffee Machine",
  targetAmount: "",
  productPrice: "18999",
  externalUrl: "https://shop.example.com/coffee",
  allowReservation: true,
  allowContributions: false,
}

describe("wishlist item schema", () => {
  it("parses a cash dream: paise, trimmed title, unique ascending suggestions", () => {
    expect(itemSchema.parse(cash)).toEqual({
      itemType: "cash",
      title: "Singapore Honeymoon",
      description: null,
      categoryId: null,
      imageUrl: null,
      isPublic: true,
      suggestedAmounts: [10_100, 50_100, 500_100],
      targetAmount: 15_000_000,
      allowContributions: true,
      allowOverfunding: false,
    })
  })

  it("parses a physical gift and ignores cash-only fields", () => {
    const parsed = itemSchema.parse(gift)
    expect(parsed).toMatchObject({
      itemType: "physical",
      productPrice: 1_899_900,
      allowReservation: true,
    })
    expect(parsed).not.toHaveProperty("targetAmount")
  })

  it.each([
    [{ targetAmount: "" }, "targetAmount"],
    [{ targetAmount: "100" }, "targetAmount"], // below ₹101
    [{ targetAmount: "100000001" }, "targetAmount"], // above ₹1 crore
    [{ targetAmount: "-5000" }, "targetAmount"],
    [{ title: "   " }, "title"],
    [{ suggestedAmounts: ["0"] }, "suggestedAmounts"],
    [{ suggestedAmounts: ["900000"] }, "suggestedAmounts"], // above the platform maximum
    [{ suggestedAmounts: ["1", "2", "3", "4", "5", "6", "7", "8", "9"] }, "suggestedAmounts"],
    [{ categoryId: "not-a-uuid" }, "categoryId"],
  ])("rejects invalid cash dream input %j", (override, field) => {
    const result = itemSchema.safeParse({ ...cash, ...override })
    expect(result.success).toBe(false)
    expect(result.error?.issues.some((issue) => issue.path[0] === field)).toBe(true)
  })

  it.each([
    "http://shop.example.com/coffee",
    "javascript:alert(1)",
    "shop.example.com/coffee",
    "https://localhost",
  ])("only accepts https product links (%s)", (externalUrl) => {
    expect(itemSchema.safeParse({ ...gift, externalUrl }).success).toBe(false)
  })

  it("requires a valid price for gifts", () => {
    expect(itemSchema.safeParse({ ...gift, productPrice: "" }).success).toBe(false)
    expect(itemSchema.safeParse({ ...gift, productPrice: "0" }).success).toBe(false)
  })

  it("rejects unknown item types", () => {
    expect(itemSchema.safeParse({ ...cash, itemType: "voucher" }).success).toBe(false)
  })
})
