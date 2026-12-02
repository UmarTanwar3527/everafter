import { describe, expect, it } from "vitest"

import { formatDateTime, formatWeddingDate } from "@/lib/dates"
import { paiseToRupeeInput, parseRupees, rupeesField } from "@/lib/validation/rupees"

describe("parseRupees", () => {
  it.each([
    ["150000", 150000],
    ["1,50,000", 150000],
    ["₹25,000", 25000],
    ["  18999 ", 18999],
    ["Rs. 501", 501],
    ["1,000,000", 1000000],
  ])("reads %j as %d rupees", (input, expected) => {
    expect(parseRupees(input)).toBe(expected)
  })

  it.each(["", "12.50", "-500", "abc", "1e5", "1234567890"])("rejects %j", (input) => {
    expect(parseRupees(input)).toBeNull()
  })
})

describe("rupeesField", () => {
  const field = rupeesField("the amount", { min: 10_100, max: 50_000_000 })

  it("converts whole rupees to paise", () => {
    expect(field.parse("1,001")).toBe(100_100)
  })

  it("explains the limits in rupees", () => {
    expect(field.safeParse("100").error?.issues[0].message).toBe("The minimum is ₹101")
    expect(field.safeParse("500001").error?.issues[0].message).toBe("The maximum is ₹5,00,000")
    expect(field.safeParse("").error?.issues[0].message).toBe("Please enter the amount")
    expect(field.safeParse("12.5").error?.issues[0].message).toMatch(/whole rupees/)
  })

  it("formats paise back into a plain input value", () => {
    expect(paiseToRupeeInput(15_000_000)).toBe("150000")
    expect(paiseToRupeeInput(null)).toBe("")
  })
})

describe("dates", () => {
  it("formats wedding dates without shifting the day", () => {
    expect(formatWeddingDate("2027-02-20")).toBe("20 February 2027")
    expect(formatWeddingDate("2027-13-40")).toBeNull()
    expect(formatWeddingDate(null)).toBeNull()
  })

  it("formats timestamps in India time", () => {
    expect(formatDateTime("2026-12-02T10:00:00Z")).toMatch(/2 Dec 2026, 3:30\s?pm/i)
  })
})
