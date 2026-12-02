import "server-only"

import { randomUUID } from "node:crypto"

import type { SupabaseClient } from "@supabase/supabase-js"

import { IMAGE_EXTENSIONS, validateImage, type ImageMime } from "@/features/media/image-validation"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { isStoragePathIn, MEDIA_BUCKET, mediaUrl } from "@/lib/media"
import type { Database } from "@/types/database"

type Db = Pick<SupabaseClient<Database>, "storage">

/** Where an upload is stored. Storage policies only let members write to their wedding's folder. */
export type MediaOwner = { kind: "wedding"; weddingId: string } | { kind: "user"; userId: string }

export interface UploadedImage {
  path: string
  url: string | null
}

export function newMediaPath(owner: MediaOwner, type: ImageMime): string {
  const folder = owner.kind === "wedding" ? `weddings/${owner.weddingId}` : `users/${owner.userId}`
  return `${folder}/${randomUUID()}.${IMAGE_EXTENSIONS[type]}`
}

/** Validates (size + file signature) and stores an image under a random, unguessable name. */
export async function uploadImage(
  db: Db,
  owner: MediaOwner,
  file: File
): Promise<ActionResult<UploadedImage>> {
  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer())
  const checked = validateImage(file, header)
  if (!checked.ok) return checked

  const path = newMediaPath(owner, checked.data)
  const { error } = await db.storage.from(MEDIA_BUCKET).upload(path, file, {
    contentType: checked.data,
    cacheControl: "31536000",
    upsert: false,
  })
  if (error) {
    console.error("[media] upload failed", { name: error.name })
    return fail("INTERNAL_ERROR", "We couldn't upload that photo. Please try again.")
  }
  return ok({ path, url: mediaUrl(path) })
}

export interface MediaScope {
  weddingId?: string
  userId: string
}

/**
 * A submitted image reference is acceptable when it is unchanged, cleared, or a fresh upload in a
 * folder the caller manages — never another wedding's or person's media, and never an external URL.
 */
export function isAcceptableImage(
  value: string | null,
  current: string | null,
  scope: MediaScope,
  { allowUserFolder = true }: { allowUserFolder?: boolean } = {}
): boolean {
  if (value === null || value === current) return true
  if (scope.weddingId && isStoragePathIn(value, "weddings", scope.weddingId)) return true
  return allowUserFolder && isStoragePathIn(value, "users", scope.userId)
}

/** Removes replaced images, best effort. Only objects inside the caller's own folders are touched. */
export async function removeReplacedImages(
  db: Db,
  paths: (string | null | undefined)[],
  scope: MediaScope
): Promise<void> {
  const removable = paths.filter(
    (path): path is string =>
      typeof path === "string" &&
      ((scope.weddingId !== undefined && isStoragePathIn(path, "weddings", scope.weddingId)) ||
        isStoragePathIn(path, "users", scope.userId))
  )
  if (removable.length === 0) return
  const { error } = await db.storage.from(MEDIA_BUCKET).remove(removable)
  // Orphaned files cost storage but never break a page, so a failed clean-up is only logged.
  if (error) console.warn("[media] clean-up failed", { name: error.name, count: removable.length })
}
