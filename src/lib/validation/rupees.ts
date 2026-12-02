import { z } from "zod"

import { formatINR, PAISE_PER_RUPEE, type Paise } from "@/lib/money"

/**
 * Form amounts are typed in whole rupees ("1,50,000", "₹25000", "18999") and stored as paise.
 * Parsing lives here so every form and Server Action applies identical rules.
 */

/** Strips the rupee sign, Indian/Western digit grouping and spaces. Returns null if not whole rupees. */
export function parseRupees(value: string): number | null {
  const cleaned = value.replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "")
  if (!/^\d{1,9}$/.test(cleaned)) return null
  return Number(cleaned)
}

/** Converts paise to the plain rupee string used in form inputs (15000000 → "150000"). */
export function paiseToRupeeInput(paise: Paise | null | undefined): string {
  if (paise === null || paise === undefined) return ""
  return String(Math.round(paise / PAISE_PER_RUPEE))
}

/** A required whole-rupee amount; outputs paise. `min`/`max` are in paise. */
export function rupeesField(label: string, { min, max }: { min: Paise; max: Paise }) {
  return z
    .string()
    .trim()
    .min(1, `Please enter ${label}`)
    .transform((value, context) => {
      const rupees = parseRupees(value)
      if (rupees === null) {
        context.addIssue({
          code: "custom",
          message: `Enter ${label} in whole rupees, e.g. ${(min / PAISE_PER_RUPEE).toLocaleString("en-IN")}`,
        })
        return z.NEVER
      }
      const paise = rupees * PAISE_PER_RUPEE
      if (paise < min) {
        context.addIssue({ code: "custom", message: `The minimum is ${formatINR(min)}` })
        return z.NEVER
      }
      if (paise > max) {
        context.addIssue({ code: "custom", message: `The maximum is ${formatINR(max)}` })
        return z.NEVER
      }
      return paise
    })
}
