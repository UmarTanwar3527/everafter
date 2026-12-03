import type { Paise } from "@/lib/money"

/**
 * The guest convenience fee: added on top of the gift, so the couple receives the full amount and
 * EverAfter doesn't absorb the payment provider's charges.
 *
 * Razorpay's standard rate is 2% + 18% GST on that fee (≈2.36%), charged on the whole payment — so
 * covering it needs ≈2.42% of the gift. The 2.5% default covers that; international cards (3% + GST)
 * cost more. Set GUEST_FEE_PERCENT (0–10) to change it; 0 turns the fee off.
 *
 * Pure and client-safe: the server computes the charged fee; the browser only displays it.
 */
export const DEFAULT_GUEST_FEE_PERCENT = 2.5
export const MAX_GUEST_FEE_PERCENT = 10

/** 2.5 (%) → 250 basis points. */
export function percentToBps(percent: number): number {
  return Math.round(percent * 100)
}

/** The fee for a gift, rounded up to the next whole rupee (₹5,001 at 2.5% → ₹126). */
export function guestFee(amount: Paise, feeBps: number): Paise {
  if (!Number.isSafeInteger(amount) || amount <= 0) return 0
  if (!Number.isFinite(feeBps) || feeBps <= 0) return 0
  const bps = Math.min(Math.round(feeBps), MAX_GUEST_FEE_PERCENT * 100)
  // amount × bps / 10,000 in paise, then up to whole rupees: one exact integer division.
  return Math.ceil((amount * bps) / 1_000_000) * 100
}

/** 250 → "2.5%". */
export function formatFeePercent(feeBps: number): string {
  return `${Number((feeBps / 100).toFixed(2))}%`
}
