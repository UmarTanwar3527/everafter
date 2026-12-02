import { startGuestContribution } from "@/features/contributions/service"
import { jsonError, jsonResult, readJson } from "@/lib/http/responses"
import { clientIp } from "@/lib/security/client-ip"

/**
 * POST /api/contributions — creates a pending contribution and a provider order.
 * Body: { itemId, amount (whole rupees, e.g. "5001"), guestName, guestEmail, message?, isAnonymous? }
 * Returns the checkout session (order id, public key id) — never secrets.
 */
export async function POST(request: Request) {
  const body = await readJson(request)
  if (body === undefined) return jsonError("VALIDATION_ERROR", "Send a JSON body")
  return jsonResult(
    await startGuestContribution(body, { ip: clientIp(request.headers), context: "route" }),
    201
  )
}
