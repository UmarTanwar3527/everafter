import "server-only"

import { cacheLife, cacheTag } from "next/cache"

import { SITEMAP_TAG, weddingSlugTag, weddingTag } from "@/features/weddings/cache"
import {
  mapPublicBlessing,
  mapPublicWedding,
  mapPublicWishlistItem,
  type PublicBlessing,
  type PublicWeddingView,
} from "@/features/weddings/public-view"
import type { Paise } from "@/lib/money"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { createSupabasePublicClient } from "@/lib/supabase/public"

/**
 * Guest-facing reads. They use the anonymous client (no cookies, no identity) and the public database
 * functions, which apply each couple's privacy settings. Results that are the same for every guest are
 * cached and tagged (features/weddings/cache.ts); anything that must be exact at the moment of a
 * decision (contribution limits) is read fresh.
 */

class PublicQueryError extends Error {
  constructor(operation: string, code: string | undefined) {
    super(`Could not ${operation} (${code ?? "unknown"})`)
    this.name = "PublicQueryError"
  }
}

/** A published, public wedding with its wishlist, or null (missing, draft, private or suspended). */
export async function getPublicWeddingView(slug: string): Promise<PublicWeddingView | null> {
  "use cache"
  cacheLife("minutes")
  cacheTag(weddingSlugTag(slug))

  if (!isSupabaseConfigured()) return null
  const supabase = createSupabasePublicClient()
  const wedding = await supabase.rpc("get_public_wedding", { p_slug: slug }).maybeSingle()
  if (wedding.error) throw new PublicQueryError("load this wedding", wedding.error.code)
  if (!wedding.data) return null

  cacheTag(weddingTag(wedding.data.id))
  const items = await supabase.rpc("get_public_wishlist", { p_wedding_id: wedding.data.id })
  if (items.error) throw new PublicQueryError("load this wishlist", items.error.code)
  return {
    wedding: mapPublicWedding(wedding.data),
    items: (items.data ?? []).map(mapPublicWishlistItem),
  }
}

/** Blessings guests may see (names/messages/amounts per the couple's settings), newest first. */
export async function getPublicBlessings(
  weddingId: string,
  itemId: string | null = null,
  limit = 24
): Promise<PublicBlessing[]> {
  "use cache"
  cacheLife("minutes")
  cacheTag(weddingTag(weddingId))

  if (!isSupabaseConfigured()) return []
  const { data, error } = await createSupabasePublicClient().rpc("get_public_blessings", {
    p_wedding_id: weddingId,
    p_item_id: itemId ?? undefined,
    p_limit: limit,
  })
  if (error) throw new PublicQueryError("load blessings", error.code)
  return (data ?? []).map(mapPublicBlessing)
}

/** Weddings whose couples allow search engines (sitemap). */
export async function getIndexableWeddings(): Promise<{ slug: string; updatedAt: string }[]> {
  "use cache"
  cacheLife("hours")
  cacheTag(SITEMAP_TAG)

  if (!isSupabaseConfigured()) return []
  const { data, error } = await createSupabasePublicClient().rpc("get_indexable_weddings")
  if (error) throw new PublicQueryError("load the sitemap", error.code)
  return (data ?? []).map((row) => ({ slug: row.slug, updatedAt: row.updated_at }))
}

/** The address of the wedding a public item belongs to, or null when the item isn't visible. */
export async function getPublicItemSlug(itemId: string): Promise<string | null> {
  if (!isSupabaseConfigured()) return null
  const { data, error } = await createSupabasePublicClient().rpc("get_public_item_slug", {
    p_item_id: itemId,
  })
  if (error) throw new PublicQueryError("find this wishlist item", error.code)
  return data ?? null
}

export type ContributionClosedReason = "item_unavailable" | "closed" | "fully_funded"

export type ContributionLimits =
  { accepts: true; min: Paise; max: Paise } | { accepts: false; reason: ContributionClosedReason }

const CLOSED_REASONS: readonly ContributionClosedReason[] = [
  "item_unavailable",
  "closed",
  "fully_funded",
]

/** What a guest may contribute right now (fresh: depends on live checkouts). */
export async function getContributionLimits(itemId: string): Promise<ContributionLimits> {
  if (!isSupabaseConfigured()) return { accepts: false, reason: "item_unavailable" }
  const { data, error } = await createSupabasePublicClient()
    .rpc("get_contribution_limits", { p_item_id: itemId })
    .maybeSingle()
  if (error) throw new PublicQueryError("check this dream", error.code)
  if (data?.accepts && data.min_amount !== null && data.max_amount !== null) {
    return { accepts: true, min: Number(data.min_amount), max: Number(data.max_amount) }
  }
  const reason = (CLOSED_REASONS as readonly string[]).includes(data?.reason ?? "")
    ? (data?.reason as ContributionClosedReason)
    : "item_unavailable"
  return { accepts: false, reason }
}
