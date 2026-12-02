/**
 * Money helpers. All amounts in EverAfter are integer paise (₹1 = 100 paise), matching the
 * BIGINT columns in Postgres. Conversion to rupees happens only at the UI edge.
 */

export type Paise = number

export const PAISE_PER_RUPEE = 100

export function isValidPaise(value: unknown): value is Paise {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
}

function assertPaise(value: number, label = "amount"): void {
  if (!isValidPaise(value)) {
    throw new RangeError(
      `${label} must be a non-negative safe integer number of paise (received ${value})`
    )
  }
}

/** Converts a rupee value (e.g. from a form input) to paise, rounding to the nearest paisa. */
export function rupeesToPaise(rupees: number): Paise {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new RangeError(`Rupee amount must be a finite, non-negative number (received ${rupees})`)
  }
  const paise = Math.round(rupees * PAISE_PER_RUPEE)
  assertPaise(paise)
  return paise
}

export function paiseToRupees(paise: Paise): number {
  assertPaise(paise)
  return paise / PAISE_PER_RUPEE
}

const wholeRupeeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
})

const exactFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const compactFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
})

/**
 * Formats paise as Indian Rupees with Indian digit grouping: 15000000 → "₹1,50,000".
 * Paise are shown only when the amount is not a whole number of rupees: 10150 → "₹101.50".
 */
export function formatINR(paise: Paise): string {
  assertPaise(paise)
  const rupees = paise / PAISE_PER_RUPEE
  return paise % PAISE_PER_RUPEE === 0
    ? wholeRupeeFormatter.format(rupees)
    : exactFormatter.format(rupees)
}

/** Compact Indian notation for tight spaces: 15000000 → "₹1.5L", 1899900 → "₹19K". */
export function formatINRCompact(paise: Paise): string {
  assertPaise(paise)
  return compactFormatter.format(paise / PAISE_PER_RUPEE)
}

export interface FundingSummary {
  target: Paise
  raised: Paise
  /** Amount still needed; never negative. */
  remaining: Paise
  /** 0–100, floored so a dream never shows 100% before it is actually fully funded. */
  percent: number
  isFullyFunded: boolean
  /** Amount raised beyond the target (only possible when overfunding is allowed). */
  overfunded: Paise
}

/**
 * Funding maths for a cash dream. `raised` must be the verified total (paid minus refunds) —
 * never include pending or failed contributions.
 */
export function summariseFunding(target: Paise, raised: Paise): FundingSummary {
  assertPaise(target, "target")
  assertPaise(raised, "raised")

  const remaining = Math.max(0, target - raised)
  const percent = target === 0 ? 0 : Math.min(100, Math.floor((raised * 100) / target))

  return {
    target,
    raised,
    remaining,
    percent,
    isFullyFunded: target > 0 && raised >= target,
    overfunded: Math.max(0, raised - target),
  }
}
