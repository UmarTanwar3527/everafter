import { z } from "zod"

import { DEFAULT_MAX_CONTRIBUTION, DEFAULT_MIN_CONTRIBUTION } from "@/config/contributions"
import { formatINR } from "@/lib/money"
import { rupeesField } from "@/lib/validation/rupees"

/**
 * Shared by client forms (instant feedback) and Server Actions (authoritative validation).
 * Limits match the database checks in supabase/migrations/20261202120100_weddings.sql.
 */

const partnerName = (label: string) =>
  z.string().trim().min(1, `Please enter ${label}`).max(60, "Please use 60 characters or fewer")

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Please use ${max.toLocaleString("en-IN")} characters or fewer`)
    .transform((value) => value || null)

/** Stored image reference (storage path) or null. Ownership is checked by the service. */
const imageReference = z.string().trim().max(2048).nullable()

const weddingDate = z
  .string()
  .trim()
  .refine((value) => value === "" || isValidIsoDate(value), "Please choose a valid date")
  .refine(
    (value) => value === "" || (value >= "2000-01-01" && value <= "2100-12-31"),
    "Please choose a date between 2000 and 2100"
  )
  .transform((value) => value || null)

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

// Step 2 — couple details
export const coupleSchema = z.object({
  partnerOneName: partnerName("the first partner's name"),
  partnerTwoName: partnerName("the second partner's name"),
  profileImage: imageReference,
})

// Step 3 — wedding details
export const detailsSchema = z.object({
  weddingDate,
  city: optionalText(80),
  venue: optionalText(160),
  story: optionalText(2000),
})

// Step 4 — page customisation (the couple photo belongs to step 2)
export const customiseSchema = z.object({
  title: optionalText(120),
  welcomeMessage: optionalText(500),
  coverImage: imageReference,
})

const toggle = z.boolean()

export const privacySchema = z
  .object({
    showDate: toggle,
    showVenue: toggle,
    showCity: toggle,
    showContributorNames: toggle,
    showContributionAmounts: toggle,
    showGuestMessages: toggle,
    allowAnonymous: toggle,
    allowSearchIndexing: toggle,
    // Couples may tighten, but not widen, the platform limits.
    minContribution: rupeesField("the minimum contribution", {
      min: DEFAULT_MIN_CONTRIBUTION,
      max: DEFAULT_MAX_CONTRIBUTION,
    }),
    maxContribution: rupeesField("the maximum contribution", {
      min: DEFAULT_MIN_CONTRIBUTION,
      max: DEFAULT_MAX_CONTRIBUTION,
    }),
  })
  .refine((values) => values.maxContribution >= values.minContribution, {
    path: ["maxContribution"],
    message: "The maximum must be at least the minimum",
  })

export const contributionLimitsHelp = `Between ${formatINR(DEFAULT_MIN_CONTRIBUTION)} and ${formatINR(DEFAULT_MAX_CONTRIBUTION)}.`

export type CoupleInput = z.input<typeof coupleSchema>
export type CoupleValues = z.output<typeof coupleSchema>
export type DetailsInput = z.input<typeof detailsSchema>
export type DetailsValues = z.output<typeof detailsSchema>
export type CustomiseInput = z.input<typeof customiseSchema>
export type CustomiseValues = z.output<typeof customiseSchema>
export type PrivacyInput = z.input<typeof privacySchema>
export type PrivacyValues = z.output<typeof privacySchema>
