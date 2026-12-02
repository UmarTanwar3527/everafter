import { reserveGift } from "@/features/reservations/service"
import { jsonError, jsonResult, readJson } from "@/lib/http/responses"
import { clientIp } from "@/lib/security/client-ip"
import { publicEnv } from "@/config/public-env"
import { ok } from "@/lib/action-result"

/**
 * POST /api/reservations — reserves a physical gift. Body: { itemId, guestName, guestEmail }.
 * Returns { reservationUrl, expiresAt }. The raw token exists only in this response and the guest's email.
 */
export async function POST(request: Request) {
  const body = await readJson(request)
  if (body === undefined) return jsonError("VALIDATION_ERROR", "Send a JSON body")
  const result = await reserveGift(body, { ip: clientIp(request.headers), context: "route" })
  if (!result.ok) return jsonResult(result)
  return jsonResult(
    ok({
      reservationUrl: new URL(result.data.path, publicEnv.appUrl).toString(),
      expiresAt: result.data.expiresAt,
    }),
    201
  )
}
