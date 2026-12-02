import { authoriseAdmin } from "@/features/admin/access"
import { getAdminOverview } from "@/features/admin/queries"
import { ok } from "@/lib/action-result"
import { jsonResult } from "@/lib/http/responses"

/** GET /api/admin/overview — platform counts (money excludes test rows). Admin or support session. */
export async function GET() {
  const session = await authoriseAdmin()
  if (!session.ok) return jsonResult(session)
  return jsonResult(ok(await getAdminOverview()))
}
