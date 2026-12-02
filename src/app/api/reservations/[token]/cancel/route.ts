import { actOnGuestReservation } from "@/features/reservations/service"
import { jsonResult } from "@/lib/http/responses"
import { clientIp } from "@/lib/security/client-ip"

/** POST /api/reservations/[token]/cancel — token holder only. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/reservations/[token]/cancel">
) {
  const { token } = await params
  return jsonResult(
    await actOnGuestReservation(token, "cancel", {
      ip: clientIp(request.headers),
      context: "route",
    })
  )
}
