import { fail, ok, type ActionResult } from "@/lib/action-result"

/**
 * Server-side image checks (docs/SECURITY.md "Malicious uploads"). The declared MIME type comes from the
 * browser and is not trusted: the file's leading bytes must match a supported image format.
 */

export const IMAGE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
} as const

export type ImageMime = keyof typeof IMAGE_EXTENSIONS

/** 4 MiB keeps uploads under typical serverless request limits; the browser resizes photos first. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024

export const ACCEPTED_IMAGE_TYPES = Object.keys(IMAGE_EXTENSIONS).join(",")

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length))
}

/** Identifies JPEG, PNG, WebP and AVIF from their signatures; returns null for anything else. */
export function sniffImageType(bytes: Uint8Array): ImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg"
  }
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length >= 8 && png.every((byte, index) => bytes[index] === byte)) {
    return "image/png"
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    return "image/webp"
  }
  // ISO-BMFF: size(4) "ftyp" major-brand(4) minor(4) compatible-brands… — AVIF lists avif/avis.
  if (bytes.length >= 16 && ascii(bytes, 4, 4) === "ftyp") {
    const boxSize = Math.min(
      bytes.length,
      (bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]
    )
    for (let offset = 8; offset + 4 <= boxSize; offset += 4) {
      const brand = ascii(bytes, offset, 4)
      if (brand === "avif" || brand === "avis") return "image/avif"
    }
  }
  return null
}

export function validateImage(file: { size: number }, header: Uint8Array): ActionResult<ImageMime> {
  if (file.size === 0) return fail("VALIDATION_ERROR", "That file is empty. Please choose a photo.")
  if (file.size > MAX_IMAGE_BYTES) {
    return fail("VALIDATION_ERROR", "That photo is too large. Please choose one under 4 MB.")
  }
  const type = sniffImageType(header)
  if (!type) {
    return fail("VALIDATION_ERROR", "Please upload a JPEG, PNG, WebP or AVIF photo.")
  }
  return ok(type)
}
