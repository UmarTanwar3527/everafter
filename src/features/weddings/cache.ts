import "server-only"

import { revalidateTag, updateTag } from "next/cache"

/**
 * Cache tags for guest-facing wedding data (docs/ARCHITECTURE.md §4).
 *
 *   wedding:<id>          everything guests see about one wedding (page, dream pages, blessings)
 *   wedding-slug:<slug>   the slug → wedding lookup, including "no such page" answers
 *   sitemap:weddings      the list of search-indexable weddings
 *
 * Server Actions use updateTag (the couple sees their own change immediately). Route Handlers and
 * background work (payment webhooks, admin decisions) use revalidateTag with an immediate expiry, so
 * the next guest sees verified progress rather than a stale bar.
 */

export const weddingTag = (weddingId: string) => `wedding:${weddingId}`
export const weddingSlugTag = (slug: string) => `wedding-slug:${slug}`
export const SITEMAP_TAG = "sitemap:weddings"

export interface WeddingCacheTarget {
  id: string
  /** Every address the page has been served under in this change (old and new slug). */
  slugs?: readonly string[]
  /** Also refresh the sitemap (publish state, slug or search-indexing changes). */
  sitemap?: boolean
}

function tagsFor(target: WeddingCacheTarget): string[] {
  return [
    weddingTag(target.id),
    ...(target.slugs ?? []).map(weddingSlugTag),
    ...(target.sitemap ? [SITEMAP_TAG] : []),
  ]
}

/** From a Server Action: read-your-own-writes. */
export function expireWeddingCacheFromAction(target: WeddingCacheTarget): void {
  for (const tag of tagsFor(target)) updateTag(tag)
}

/** From a Route Handler, webhook or job: the next request renders fresh data. */
export function expireWeddingCache(target: WeddingCacheTarget): void {
  for (const tag of tagsFor(target)) revalidateTag(tag, { expire: 0 })
}
