import { z } from "zod"

import { DEFAULT_MAX_CONTRIBUTION } from "@/config/contributions"
import { formatINR, PAISE_PER_RUPEE, type Paise } from "@/lib/money"
import { parseRupees, rupeesField } from "@/lib/validation/rupees"

/**
 * Wishlist item validation shared by the item form and the Server Actions. Field limits mirror the
 * wishlist_items checks in supabase/migrations/20261202120200_wishlist.sql.
 */

export const ITEM_LIMITS = {
  title: 100,
  description: 1000,
  suggestedAmounts: 8,
  /** ₹101 — a dream smaller than the smallest contribution makes no sense. */
  minTarget: 10_100,
  /** ₹1,00,00,000 (one crore). */
  maxTarget: 1_000_000_000,
  minPrice: 100,
  maxPrice: 1_000_000_000,
} as const satisfies Record<string, number>

export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === "https:" && Boolean(url.hostname.includes("."))
  } catch {
    return false
  }
}

/** Rupee strings from the amount chips → unique, ascending paise values. */
const suggestedAmounts = z
  .array(z.string())
  .max(ITEM_LIMITS.suggestedAmounts, `Use up to ${ITEM_LIMITS.suggestedAmounts} suggested amounts`)
  .transform((values, context) => {
    const paise: Paise[] = []
    for (const value of values) {
      const rupees = parseRupees(value)
      if (rupees === null || rupees < 1) {
        context.addIssue({ code: "custom", message: `"${value}" isn't a whole-rupee amount` })
        return z.NEVER
      }
      if (rupees * PAISE_PER_RUPEE > DEFAULT_MAX_CONTRIBUTION) {
        context.addIssue({
          code: "custom",
          message: `Suggested amounts can be at most ${formatINR(DEFAULT_MAX_CONTRIBUTION)}`,
        })
        return z.NEVER
      }
      paise.push(rupees * PAISE_PER_RUPEE)
    }
    return [...new Set(paise)].sort((a, b) => a - b)
  })

const common = {
  title: z
    .string()
    .trim()
    .min(1, "Please give this a title")
    .max(ITEM_LIMITS.title, `Please use ${ITEM_LIMITS.title} characters or fewer`),
  description: z
    .string()
    .trim()
    .max(ITEM_LIMITS.description, "Please use 1,000 characters or fewer")
    .transform((value) => value || null),
  categoryId: z
    .string()
    .trim()
    .transform((value) => value || null)
    .pipe(z.uuid("Please choose a category from the list").nullable()),
  imageUrl: z.string().trim().max(2048).nullable(),
  isPublic: z.boolean(),
  suggestedAmounts,
}

export const cashItemSchema = z.object({
  itemType: z.literal("cash"),
  ...common,
  targetAmount: rupeesField("a target amount", {
    min: ITEM_LIMITS.minTarget,
    max: ITEM_LIMITS.maxTarget,
  }),
  allowContributions: z.boolean(),
  allowOverfunding: z.boolean(),
})

export const physicalItemSchema = z.object({
  itemType: z.literal("physical"),
  ...common,
  productPrice: rupeesField("the price", { min: ITEM_LIMITS.minPrice, max: ITEM_LIMITS.maxPrice }),
  externalUrl: z
    .string()
    .trim()
    .max(2048, "That link is too long")
    .refine(
      (value) => value === "" || isHttpsUrl(value),
      "Please paste the full product link, starting with https://"
    )
    .transform((value) => value || null),
  allowReservation: z.boolean(),
  /** Optional: guests may also chip in cash towards the gift. */
  allowContributions: z.boolean(),
})

export const itemSchema = z.discriminatedUnion("itemType", [cashItemSchema, physicalItemSchema])

export type ItemValues = z.output<typeof itemSchema>

/**
 * The item form's flat field state (both item types). The schema ignores fields that do not belong
 * to the selected type.
 */
export interface ItemFormValues {
  itemType: "cash" | "physical"
  title: string
  description: string
  categoryId: string
  imageUrl: string | null
  isPublic: boolean
  suggestedAmounts: string[]
  targetAmount: string
  allowContributions: boolean
  allowOverfunding: boolean
  productPrice: string
  externalUrl: string
  allowReservation: boolean
}

export const ITEM_FORM_FIELDS = [
  "title",
  "description",
  "categoryId",
  "imageUrl",
  "suggestedAmounts",
  "targetAmount",
  "productPrice",
  "externalUrl",
] as const satisfies readonly (keyof ItemFormValues)[]
