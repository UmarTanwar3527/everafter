import { describe, expect, it } from "vitest"

import {
  formatINR,
  formatINRCompact,
  isValidPaise,
  paiseToRupees,
  rupeesToPaise,
  summariseFunding,
} from "@/lib/money"

describe("rupeesToPaise / paiseToRupees", () => {
  it("converts the brief's example: ₹1,50,000 = 15,000,000 paise", () => {
    expect(rupeesToPaise(150_000)).toBe(15_000_000)
    expect(paiseToRupees(15_000_000)).toBe(150_000)
  })

  it("rounds floating-point rupee input to the nearest paisa", () => {
    expect(rupeesToPaise(18_999.99)).toBe(1_899_999)
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30)
  })

  it("rejects negative, non-finite and unsafe values", () => {
    expect(() => rupeesToPaise(-1)).toThrow(RangeError)
    expect(() => rupeesToPaise(Number.NaN)).toThrow(RangeError)
    expect(() => rupeesToPaise(Number.POSITIVE_INFINITY)).toThrow(RangeError)
    expect(() => paiseToRupees(10.5)).toThrow(RangeError)
  })

  it("validates paise values", () => {
    expect(isValidPaise(0)).toBe(true)
    expect(isValidPaise(10_100)).toBe(true)
    expect(isValidPaise(-100)).toBe(false)
    expect(isValidPaise(1.5)).toBe(false)
    expect(isValidPaise("100")).toBe(false)
    expect(isValidPaise(Number.MAX_SAFE_INTEGER + 1)).toBe(false)
  })
})

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR(15_000_000)).toBe("₹1,50,000")
    expect(formatINR(50_000_000)).toBe("₹5,00,000")
    expect(formatINR(1_899_900)).toBe("₹18,999")
    expect(formatINR(10_100)).toBe("₹101")
    expect(formatINR(0)).toBe("₹0")
  })

  it("shows paise only when present", () => {
    expect(formatINR(10_150)).toBe("₹101.50")
  })

  it("formats compact amounts in lakh and crore", () => {
    expect(formatINRCompact(15_000_000)).toBe("₹1.5L")
    expect(formatINRCompact(1_000_000_000)).toBe("₹1Cr")
  })
})

describe("summariseFunding", () => {
  it("summarises a partly funded dream", () => {
    expect(summariseFunding(15_000_000, 9_750_000)).toEqual({
      target: 15_000_000,
      raised: 9_750_000,
      remaining: 5_250_000,
      percent: 65,
      isFullyFunded: false,
      overfunded: 0,
    })
  })

  it("never rounds up to 100% before the target is reached", () => {
    const summary = summariseFunding(10_000, 9_999)
    expect(summary.percent).toBe(99)
    expect(summary.isFullyFunded).toBe(false)
  })

  it("caps percent at 100 and reports overfunding separately", () => {
    const summary = summariseFunding(10_000, 12_500)
    expect(summary.percent).toBe(100)
    expect(summary.remaining).toBe(0)
    expect(summary.isFullyFunded).toBe(true)
    expect(summary.overfunded).toBe(2_500)
  })

  it("handles a zero target without dividing by zero", () => {
    expect(summariseFunding(0, 0)).toMatchObject({ percent: 0, isFullyFunded: false })
  })
})
