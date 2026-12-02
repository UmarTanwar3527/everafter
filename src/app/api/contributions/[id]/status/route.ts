import { z } from "zod"

import { ok } from "@/lib/action-result"
import { jsonError, jsonResult } from "@/lib/http/responses"
import { getContributionStatus } from "@/lib/payments/payment-service"
import { clientIp } from "@/lib/security/client-ip"
import { GUEST_LIMITS, isWithinRateLimit } from "@/lib/security/rate-limit"

/** GET /api/contributions/[id]/status — `{ status, isTest }` only; no personal data. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/contributions/[id]/status">
) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return jsonError("NOT_FOUND", "Contribution not found")
  const { limit, windowSeconds } = GUEST_LIMITS.statusPolling
  if (!(await isWithinRateLimit(`status-api:${clientIp(request.headers)}`, limit, windowSeconds))) {
    return jsonError("RATE_LIMITED", "Too many requests")
  }
  const status = await getContributionStatus(id)
  if (!status) return jsonError("NOT_FOUND", "Contribution not found")
  return jsonResult(ok(status))
}
