import { z } from "zod"

import { getPublicItemSlug, getPublicWeddingView } from "@/features/weddings/public-queries"
import { ok } from "@/lib/action-result"
import { jsonError, jsonResult } from "@/lib/http/responses"

/** GET /api/wishlist/[id] — one public wishlist item with its wedding's address. */
export async function GET(_request: Request, { params }: RouteContext<"/api/wishlist/[id]">) {
  const { id } = await params
  if (!z.uuid().safeParse(id).success) return jsonError("NOT_FOUND", "Item not found")
  const slug = await getPublicItemSlug(id)
  const view = slug ? await getPublicWeddingView(slug) : null
  const item = view?.items.find((entry) => entry.id === id)
  if (!view || !item) return jsonError("NOT_FOUND", "Item not found")
  return jsonResult(ok({ item, wedding: { slug: view.wedding.slug, id: view.wedding.id } }))
}
