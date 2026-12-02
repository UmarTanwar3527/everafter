"use server"

import { refresh } from "next/cache"
import { headers } from "next/headers"
import { z } from "zod"

import { COUPLE_RESERVATION_ACTIONS } from "@/features/reservations/schemas"
import {
  actOnGuestReservation,
  reserveGift,
  type ReservationStatus,
} from "@/features/reservations/service"
import { authoriseWedding } from "@/features/weddings/access"
import { expireWeddingCacheFromAction } from "@/features/weddings/cache"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { trackServerEvent, analyticsUserId } from "@/lib/analytics/server"
import { clientIp } from "@/lib/security/client-ip"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { dbFailure } from "@/lib/supabase/errors"
import type { Route } from "next"

async function context() {
  return { ip: clientIp(await headers()), context: "action" as const }
}

/** Guest: reserve a gift (no account). */
export async function reserveGiftAction(
  input: unknown
): Promise<ActionResult<{ path: Route; expiresAt: string }>> {
  const result = await reserveGift(input, await context())
  if (!result.ok) return result
  return ok({ path: result.data.path, expiresAt: result.data.expiresAt })
}

/** Guest, with the secret link: mark purchased, release, or extend the hold. */
export async function reservationAction(
  token: unknown,
  action: unknown
): Promise<ActionResult<{ status: ReservationStatus }>> {
  const result = await actOnGuestReservation(token, action, await context())
  if (result.ok) refresh()
  return result
}

/** Couple: manage a reservation of one of their own gifts. */
export async function manageReservationAction(
  reservationId: unknown,
  action: unknown
): Promise<ActionResult> {
  const parsed = z
    .object({ id: z.uuid(), action: z.enum(COUPLE_RESERVATION_ACTIONS) })
    .safeParse({ id: reservationId, action })
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const { data, error } = await (
    await createSupabaseServerClient()
  ).rpc("manage_gift_reservation", {
    p_reservation_id: parsed.data.id,
    p_action: parsed.data.action,
  })
  if (error) return dbFailure(error, "manage reservation")
  if (data === "not_found") return fail("NOT_FOUND", "We couldn't find that reservation.")
  if (data === "not_allowed") {
    return fail("CONFLICT", "That isn't possible for this reservation any more. Please refresh.")
  }
  if (parsed.data.action === "mark_purchased") {
    trackServerEvent("gift_marked_purchased", analyticsUserId(session.data.user.id), {
      by: "couple",
    })
  }
  expireWeddingCacheFromAction({ id: session.data.wedding.id })
  refresh()
  return ok(undefined)
}
