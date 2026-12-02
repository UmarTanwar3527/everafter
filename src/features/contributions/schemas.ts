import { z } from "zod"

import { type Paise } from "@/lib/money"
import { rupeesField } from "@/lib/validation/rupees"

/**
 * Guest contribution input, shared by the guest form (instant feedback against the limits shown) and
 * the server (authoritative). The server re-checks every limit in the database under a row lock, so the
 * bounds here are guidance; the absolute ceiling below only rejects absurd input early.
 */

export const GUEST_MESSAGE_MAX = 500
const ABSOLUTE_MAX: Paise = 1_00_00_000_00 // ₹1 crore

const guestEmail = z
  .string()
  .trim()
  .min(1, "Please enter your email address")
  .max(254, "That email address is too long")
  .pipe(z.email("Please enter a valid email address"))
  .transform((value) => value.toLowerCase())

export const guestNameSchema = z
  .string()
  .trim()
  .min(2, "Please enter your name")
  .max(80, "Please use 80 characters or fewer")

function contributionShape(limits: { min: Paise; max: Paise }) {
  return z.object({
    amount: rupeesField("an amount", limits),
    guestName: guestNameSchema,
    guestEmail,
    message: z
      .string()
      .trim()
      .max(GUEST_MESSAGE_MAX, `Please keep your message under ${GUEST_MESSAGE_MAX} characters`)
      .default(""),
    isAnonymous: z.boolean().default(false),
    /** Honeypot: hidden from people, often filled by bots. Must stay empty. */
    website: z.string().max(200).default(""),
  })
}

/** Client-side: validates against the limits the page was rendered with. */
export function contributionFormSchema(limits: { min: Paise; max: Paise }) {
  return contributionShape(limits)
}

/** Server-side: the item id plus the same fields; real limits come from the database. */
export const startContributionSchema = contributionShape({ min: 100, max: ABSOLUTE_MAX }).extend({
  itemId: z.uuid("That wishlist item could not be found"),
})

export type ContributionFormValues = z.input<ReturnType<typeof contributionFormSchema>>
export type StartContributionInput = z.output<typeof startContributionSchema>

export const CONTRIBUTION_FORM_FIELDS = [
  "amount",
  "guestName",
  "guestEmail",
  "message",
  "isAnonymous",
] as const

export const receiptQuerySchema = z.object({
  contribution: z.uuid(),
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
})

export const simulateOutcomeSchema = z.enum(["captured", "failed"])
