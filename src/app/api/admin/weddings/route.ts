import type { NextRequest } from "next/server"

import { authoriseAdmin } from "@/features/admin/access"
import { searchWeddings } from "@/features/admin/queries"
import { ok } from "@/lib/action-result"
import { jsonResult } from "@/lib/http/responses"
import { oneOf, pageParam, textParam } from "@/lib/search-params"

/** GET /api/admin/weddings?query=&status=published|draft|suspended&page= */
export async function GET(request: NextRequest) {
  const session = await authoriseAdmin()
  if (!session.ok) return jsonResult(session)
  const params = Object.fromEntries(request.nextUrl.searchParams)
  return jsonResult(
    ok(
      await searchWeddings({
        q: textParam(params, "query") || textParam(params, "q"),
        filter: oneOf(params, "status", ["published", "draft", "suspended"] as const),
        page: pageParam(params),
      })
    )
  )
}
