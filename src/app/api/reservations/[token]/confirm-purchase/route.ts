import { actOnGuestReservation } from "@/features/reservations/service"
import { jsonResult } from "@/lib/http/responses"
import { clientIp } from "@/lib/security/client-ip"

/** POST /api/reservations/[token]/confirm-purchase — token holder only. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/reservations/[token]/confirm-purchase">
) {
  const { token } = await params
  return jsonResult(
    await actOnGuestReservation(token, "confirm_purchase", {
      ip: clientIp(request.headers),
      context: "route",
    })
  )
}
