import { getGuestReservation } from "@/features/reservations/service"
import { ok } from "@/lib/action-result"
import { jsonError, jsonResult } from "@/lib/http/responses"
import { clientIp } from "@/lib/security/client-ip"
import { GUEST_LIMITS, isWithinRateLimit } from "@/lib/security/rate-limit"

/** GET /api/reservations/[token] — the token holder's reservation and gift details. */
export async function GET(request: Request, { params }: RouteContext<"/api/reservations/[token]">) {
  const { limit, windowSeconds } = GUEST_LIMITS.reservationAction
  if (
    !(await isWithinRateLimit(
      `reservation-read:${clientIp(request.headers)}`,
      limit,
      windowSeconds
    ))
  ) {
    return jsonError("RATE_LIMITED", "Too many requests")
  }
  const { token } = await params
  const reservation = await getGuestReservation(token)
  if (!reservation) return jsonError("NOT_FOUND", "Reservation not found")
  return jsonResult(ok(reservation))
}
