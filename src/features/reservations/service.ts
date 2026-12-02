import "server-only"

import { randomUUID } from "node:crypto"
import type { Route } from "next"

import { notifyGiftPurchased, notifyGiftReserved } from "@/features/notifications/service"
import {
  GUEST_RESERVATION_ACTIONS,
  RESERVATION_HOLD_DAYS,
  reservationTokenSchema,
  reserveSchema,
  type GuestReservationAction,
} from "@/features/reservations/schemas"
import { expireWeddingCache, expireWeddingCacheFromAction } from "@/features/weddings/cache"
import { getPublicItemSlug } from "@/features/weddings/public-queries"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { trackServerEvent } from "@/lib/analytics/server"
import { runAfterResponse } from "@/lib/background"
import { GUEST_LIMITS, isWithinRateLimit } from "@/lib/security/rate-limit"
import { deriveGuestToken, hashToken } from "@/lib/security/tokens"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { getServerEnv } from "@/config/env"

/**
 * Physical gift reservations for guests (PROJECT_BRIEF §14). The database functions lock the gift and
 * enforce one active reservation per gift; this module handles validation, rate limits, the guest's
 * secret link, cache refreshes and notifications. Shared by Server Actions and the JSON API.
 */

type Context = { ip: string; context: "action" | "route" }

export type ReservationStatus = "reserved" | "purchased" | "cancelled" | "expired"

export interface GuestReservation {
  id: string
  status: ReservationStatus
  guestName: string
  expiresAt: string
  purchasedAt: string | null
  cancelledAt: string | null
  createdAt: string
  canExtend: boolean
  item: {
    id: string
    title: string
    description: string | null
    imageUrl: string | null
    price: number | null
    externalUrl: string | null
  }
  wedding: { id: string; slug: string; partnerOneName: string; partnerTwoName: string }
}

const STATUSES: readonly ReservationStatus[] = ["reserved", "purchased", "cancelled", "expired"]

function available(): boolean {
  return isSupabaseConfigured() && Boolean(getServerEnv().SUPABASE_SECRET_KEY)
}

const UNAVAILABLE = fail("SERVICE_UNAVAILABLE", "Gift reservations aren't available right now.")
const RATE_LIMITED = fail(
  "RATE_LIMITED",
  "You're going a little fast. Please wait a moment and try again."
)

function refreshPage(weddingId: string, context: Context["context"]) {
  if (context === "action") expireWeddingCacheFromAction({ id: weddingId })
  else expireWeddingCache({ id: weddingId })
}

export function reservationPath(token: string): Route {
  return `/reservation/${token}` as Route
}

const RESERVE_OUTCOMES: Record<string, ActionResult<never>> = {
  item_unavailable: fail("NOT_FOUND", "This gift is no longer on the wishlist."),
  not_reservable: fail("CONFLICT", "This gift can't be reserved."),
  already_reserved: fail(
    "CONFLICT",
    "Someone has just reserved this gift. Please choose another one."
  ),
  already_purchased: fail("CONFLICT", "This gift has already been bought by another guest."),
}

export async function reserveGift(
  input: unknown,
  { ip, context }: Context
): Promise<ActionResult<{ token: string; path: Route; expiresAt: string }>> {
  const parsed = reserveSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  if (parsed.data.website)
    return fail("VALIDATION_ERROR", "Please check your details and try again.")
  if (!available()) return UNAVAILABLE
  const { limit, windowSeconds } = GUEST_LIMITS.reserveGift
  if (!(await isWithinRateLimit(`reserve:${ip}`, limit, windowSeconds))) return RATE_LIMITED

  if (!(await getPublicItemSlug(parsed.data.itemId))) {
    return fail("NOT_FOUND", "This gift is no longer on the wishlist.")
  }

  const reservationId = randomUUID()
  const token = deriveGuestToken("reservation", reservationId)
  const { data, error } = await createSupabaseAdminClient()
    .rpc("create_gift_reservation", {
      p_reservation_id: reservationId,
      p_item_id: parsed.data.itemId,
      p_guest_name: parsed.data.guestName,
      p_guest_email: parsed.data.guestEmail,
      p_token_hash: hashToken(token),
      p_hold_days: RESERVATION_HOLD_DAYS,
    })
    .maybeSingle()
  if (error || !data) {
    console.error("[reservations] reserve failed", { code: error?.code ?? "no row" })
    return fail("INTERNAL_ERROR", "Something went wrong on our side. Please try again in a moment.")
  }
  if (data.outcome !== "created" || !data.expires_at) {
    return RESERVE_OUTCOMES[data.outcome] ?? RESERVE_OUTCOMES.not_reservable
  }

  if (data.wedding_id) refreshPage(data.wedding_id, context)
  runAfterResponse("notify gift reserved", () => notifyGiftReserved(reservationId))
  trackServerEvent("gift_reserved", `r_${reservationId}`, { wedding_id: data.wedding_id ?? "" })
  return ok({ token, path: reservationPath(token), expiresAt: data.expires_at })
}

/** The guest's reservation for a link token, or null. */
export async function getGuestReservation(token: string): Promise<GuestReservation | null> {
  if (!reservationTokenSchema.safeParse(token).success || !available()) return null
  const { data, error } = await createSupabaseAdminClient()
    .rpc("get_reservation_by_token", { p_token_hash: hashToken(token) })
    .maybeSingle()
  if (error) throw new Error(`Could not load the reservation (${error.code ?? "unknown"})`)
  if (!data) return null
  return {
    id: data.id,
    status: (STATUSES as readonly string[]).includes(data.status)
      ? (data.status as ReservationStatus)
      : "expired",
    guestName: data.guest_name,
    expiresAt: data.expires_at,
    purchasedAt: data.purchased_at ?? null,
    cancelledAt: data.cancelled_at ?? null,
    createdAt: data.created_at,
    canExtend: data.can_extend,
    item: {
      id: data.item_id,
      title: data.item_title,
      description: data.item_description ?? null,
      imageUrl: data.item_image_url ?? null,
      price: data.product_price === null ? null : Number(data.product_price),
      externalUrl: data.external_url ?? null,
    },
    wedding: {
      id: data.wedding_id,
      slug: data.wedding_slug,
      partnerOneName: data.partner_one_name,
      partnerTwoName: data.partner_two_name,
    },
  }
}

const ACTION_OUTCOMES: Record<string, ActionResult<never>> = {
  not_found: fail("NOT_FOUND", "We couldn't find that reservation."),
  not_allowed: fail("CONFLICT", "That isn't possible for this reservation any more."),
  taken: fail(
    "CONFLICT",
    "Another guest has reserved this gift since your hold ended. If you've already bought it, please let the couple know directly."
  ),
}

export async function actOnGuestReservation(
  token: unknown,
  action: unknown,
  { ip, context }: Context
): Promise<ActionResult<{ status: ReservationStatus }>> {
  const parsedToken = reservationTokenSchema.safeParse(token)
  const parsedAction = (GUEST_RESERVATION_ACTIONS as readonly unknown[]).includes(action)
  if (!parsedToken.success || !parsedAction)
    return fail("NOT_FOUND", "We couldn't find that reservation.")
  if (!available()) return UNAVAILABLE
  const { limit, windowSeconds } = GUEST_LIMITS.reservationAction
  if (!(await isWithinRateLimit(`reservation-action:${ip}`, limit, windowSeconds)))
    return RATE_LIMITED

  const { data, error } = await createSupabaseAdminClient()
    .rpc("act_on_reservation", {
      p_token_hash: hashToken(parsedToken.data),
      p_action: action as GuestReservationAction,
    })
    .maybeSingle()
  if (error || !data) {
    console.error("[reservations] action failed", { code: error?.code ?? "no row" })
    return fail("INTERNAL_ERROR", "Something went wrong on our side. Please try again in a moment.")
  }
  if (data.outcome !== "applied" && data.outcome !== "duplicate") {
    return ACTION_OUTCOMES[data.outcome] ?? ACTION_OUTCOMES.not_allowed
  }
  if (data.outcome === "applied" && data.wedding_id) refreshPage(data.wedding_id, context)
  if (data.newly_purchased && data.reservation_id) {
    const reservationId = data.reservation_id
    runAfterResponse("notify gift purchased", () => notifyGiftPurchased(reservationId))
    trackServerEvent("gift_marked_purchased", `r_${reservationId}`, { by: "guest" })
  }
  const status = (STATUSES as readonly string[]).includes(data.status ?? "")
    ? (data.status as ReservationStatus)
    : "reserved"
  return ok({ status })
}
