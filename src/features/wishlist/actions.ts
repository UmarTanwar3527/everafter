"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { authoriseWedding, type WeddingSession } from "@/features/weddings/access"
import { expireWeddingCacheFromAction } from "@/features/weddings/cache"
import { completeOnboardingStep } from "@/features/weddings/service"
import { itemSchema } from "@/features/wishlist/schemas"
import {
  createItem,
  removeItem,
  reorderItems,
  setItemStatus,
  updateItem,
} from "@/features/wishlist/service"
import { ITEM_STATUSES } from "@/features/wishlist/types"
import { fail, validationFailure, type ActionResult } from "@/lib/action-result"
import { analyticsUserId, trackServerEvent } from "@/lib/analytics/server"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/** Wishlist Server Actions: validate → authorise (DAL) → service → refresh guest page and dashboard. */

function refreshGuestPage(session: WeddingSession) {
  expireWeddingCacheFromAction({ id: session.wedding.id })
}

const itemId = z.uuid("That item could not be found")

const saveOptions = z
  .object({
    itemId: itemId.optional(),
    /** True when saving the first item during onboarding (unlocks the preview step). */
    onboarding: z.boolean().optional(),
  })
  .default({})

export async function saveWishlistItemAction(
  input: unknown,
  options?: unknown
): Promise<ActionResult<{ itemId: string }>> {
  const parsed = itemSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  const opts = saveOptions.safeParse(options)
  if (!opts.success) return fail("VALIDATION_ERROR", "That item could not be saved.")

  const session = await authoriseWedding()
  if (!session.ok) return session
  const db = await createSupabaseServerClient()
  const { user } = session.data

  const result = opts.data.itemId
    ? await updateItem(db, session.data, user.id, opts.data.itemId, parsed.data)
    : await createItem(db, session.data, user.id, parsed.data)
  if (!result.ok) return result

  if (!opts.data.itemId) {
    trackServerEvent("wishlist_item_created", analyticsUserId(user.id), {
      item_type: parsed.data.itemType,
    })
  }
  if (opts.data.onboarding) {
    const step = await completeOnboardingStep(db, session.data, 5)
    if (!step.ok) return step
  }
  refreshGuestPage(session.data)
  refresh()
  return result
}

export async function setWishlistItemStatusAction(
  id: unknown,
  status: unknown
): Promise<ActionResult> {
  const parsed = z.object({ id: itemId, status: z.enum(ITEM_STATUSES) }).safeParse({ id, status })
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await setItemStatus(
    await createSupabaseServerClient(),
    session.data,
    parsed.data.id,
    parsed.data.status
  )
  if (result.ok) {
    refreshGuestPage(session.data)
    refresh()
  }
  return result
}

/** Deletes, or archives when contributions/reservations exist. */
export async function removeWishlistItemAction(
  id: unknown
): Promise<ActionResult<{ outcome: "deleted" | "archived" }>> {
  const parsed = itemId.safeParse(id)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await removeItem(
    await createSupabaseServerClient(),
    session.data,
    session.data.user.id,
    parsed.data
  )
  if (result.ok) {
    refreshGuestPage(session.data)
    refresh()
  }
  return result
}

export async function reorderWishlistAction(ids: unknown): Promise<ActionResult> {
  const parsed = z.array(itemId).min(1).max(500).safeParse(ids)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await reorderItems(await createSupabaseServerClient(), session.data, parsed.data)
  if (result.ok) {
    refreshGuestPage(session.data)
    refresh()
  }
  return result
}
