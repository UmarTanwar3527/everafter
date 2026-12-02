import { publicEnv } from "@/config/public-env"

/**
 * Wedding media lives in the public `wedding-media` Supabase Storage bucket. The database stores
 * object paths (`weddings/<wedding-id>/<uuid>.webp`, `users/<user-id>/<uuid>.webp`); this module turns
 * them into URLs. Bundled site images (`/images/…`, used by demo content) pass through unchanged.
 *
 * Arbitrary external URLs are deliberately never rendered: a third-party image on a public wedding
 * page would let that host track every guest who opens it.
 */

export const MEDIA_BUCKET = "wedding-media"

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
const STORAGE_PATH = new RegExp(`^(weddings|users)/${UUID}/${UUID}\\.(jpg|png|webp|avif)$`)
const SITE_IMAGE = /^\/images\/[a-z0-9/_-]+\.(jpg|jpeg|png|webp|avif)$/i

export function isStoragePath(value: string): boolean {
  return STORAGE_PATH.test(value)
}

/** True when `path` is a media object inside the given folder (`weddings/<id>` or `users/<id>`). */
export function isStoragePathIn(value: string, folder: "weddings" | "users", id: string): boolean {
  return isStoragePath(value) && value.startsWith(`${folder}/${id}/`)
}

export function storagePublicUrl(
  path: string,
  supabaseUrl = publicEnv.supabase?.url
): string | null {
  if (!supabaseUrl || !isStoragePath(path)) return null
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${MEDIA_BUCKET}/${path}`
}

/** Resolves a stored image reference to a URL, or null when there is nothing safe to show. */
export function mediaUrl(
  value: string | null | undefined,
  supabaseUrl = publicEnv.supabase?.url
): string | null {
  if (!value) return null
  if (SITE_IMAGE.test(value)) return value
  return storagePublicUrl(value, supabaseUrl)
}
