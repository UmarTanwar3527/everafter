import { getPublicWeddingView } from "@/features/weddings/public-queries"
import { isValidSlug } from "@/features/weddings/slug"
import { jsonError, jsonResult } from "@/lib/http/responses"
import { ok } from "@/lib/action-result"

/** GET /api/weddings/[slug] — a published wedding as guests see it (privacy settings applied). */
export async function GET(_request: Request, { params }: RouteContext<"/api/weddings/[slug]">) {
  const { slug } = await params
  const normalised = slug.trim().toLowerCase()
  const view = isValidSlug(normalised) ? await getPublicWeddingView(normalised) : null
  if (!view) return jsonError("NOT_FOUND", "Wedding not found")
  return jsonResult(ok(view))
}
