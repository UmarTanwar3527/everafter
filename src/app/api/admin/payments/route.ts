import type { NextRequest } from "next/server"

import { authoriseAdmin } from "@/features/admin/access"
import { searchPayments } from "@/features/admin/queries"
import { ok } from "@/lib/action-result"
import { jsonResult } from "@/lib/http/responses"
import { flagParam, oneOf, pageParam, textParam } from "@/lib/search-params"

const STATUSES = [
  "created",
  "authorized",
  "captured",
  "failed",
  "partially_refunded",
  "refunded",
  "flagged",
] as const

/** GET /api/admin/payments?query=&status=&test=1&page= — search by provider reference or guest email. */
export async function GET(request: NextRequest) {
  const session = await authoriseAdmin()
  if (!session.ok) return jsonResult(session)
  const params = Object.fromEntries(request.nextUrl.searchParams)
  return jsonResult(
    ok(
      await searchPayments({
        q: textParam(params, "query") || textParam(params, "q"),
        status: oneOf(params, "status", STATUSES),
        includeTest: flagParam(params, "test"),
        page: pageParam(params),
      })
    )
  )
}
