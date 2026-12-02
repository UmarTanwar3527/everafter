import { resumeGuestCheckout } from "@/features/contributions/service"
import { jsonError, jsonResult, readJson } from "@/lib/http/responses"
import { clientIp } from "@/lib/security/client-ip"

/**
 * POST /api/payments/create-order — the checkout session for an existing pending contribution
 * (re-opening checkout). Body: { contribution, token }. New contributions use POST /api/contributions.
 */
export async function POST(request: Request) {
  const body = await readJson(request)
  if (body === undefined) return jsonError("VALIDATION_ERROR", "Send a JSON body")
  return jsonResult(
    await resumeGuestCheckout(body, { ip: clientIp(request.headers), context: "route" })
  )
}
