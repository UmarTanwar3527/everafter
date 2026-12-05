import { z } from "zod"

import type { Paise } from "@/lib/money"

/**
 * Product analytics events (PROJECT_BRIEF §26) and the only properties each may carry. Nothing here may
 * identify a guest: no names, emails, messages, payment ids or exact amounts tied to a person.
 */

export const ANALYTICS_EVENTS = [
  "signup_completed",
  "wedding_created",
  "wedding_published",
  "wishlist_item_created",
  "wedding_page_viewed",
  "dream_viewed",
  "contribution_started",
  "checkout_started",
  "contribution_completed",
  "gift_reserved",
  "gift_marked_purchased",
  "wedding_link_shared",
  "member_invited",
  "invitation_accepted",
] as const

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number]

/** Events the browser may send through /api/analytics (everything else is server-side only). */
export const CLIENT_EVENTS = [
  "wedding_page_viewed",
  "dream_viewed",
  "contribution_started",
  "wedding_link_shared",
] as const satisfies readonly AnalyticsEvent[]

export type ClientAnalyticsEvent = (typeof CLIENT_EVENTS)[number]

const uuid = z.uuid()

/** Allowed properties for client events; unknown properties are dropped. */
export const clientEventSchema = z.object({
  event: z.enum(CLIENT_EVENTS),
  /** Random per-tab id generated in the browser (no cookies, not linked to a person). */
  sessionId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  properties: z
    .object({
      wedding_id: uuid.optional(),
      item_id: uuid.optional(),
      item_type: z.enum(["cash", "physical"]).optional(),
      channel: z.enum(["whatsapp", "copy_link", "native"]).optional(),
      audience: z.enum(["couple", "guest"]).optional(),
    })
    .strip()
    .default({}),
})

export type ClientEventInput = z.infer<typeof clientEventSchema>

/** Coarse amount bands so totals can be analysed without exact amounts per person. */
export function amountBand(amount: Paise): string {
  const rupees = amount / 100
  if (rupees < 1_001) return "under_1k"
  if (rupees < 5_001) return "1k_5k"
  if (rupees < 25_001) return "5k_25k"
  if (rupees < 1_00_001) return "25k_1l"
  return "over_1l"
}
