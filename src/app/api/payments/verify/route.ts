import { verifyGuestCheckout } from "@/features/contributions/service"
import { jsonError, jsonResult, readJson } from "@/lib/http/responses"
import { clientIp } from "@/lib/security/client-ip"

/**
 * POST /api/payments/verify — verifies a Razorpay Checkout result.
 * Body: { contributionId, token, orderId, paymentId, signature }. The signature is checked, then the
 * payment is confirmed with Razorpay's API before anything is recorded.
 */
export async function POST(request: Request) {
  const body = await readJson(request)
  if (body === undefined) return jsonError("VALIDATION_ERROR", "Send a JSON body")
  return jsonResult(
    await verifyGuestCheckout(body, { ip: clientIp(request.headers), context: "route" })
  )
}
