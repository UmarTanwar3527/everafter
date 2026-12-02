/**
 * Browser-side photo preparation before upload:
 *   - downsizes large photos (phones produce 4000px+, 5–12 MB images) so uploads stay fast and under
 *     the server's 4 MB limit;
 *   - re-encodes the pixels, which drops EXIF metadata such as GPS location from couples' photos.
 * The server still validates every upload (src/features/media/image-validation.ts).
 */

export const MAX_IMAGE_DIMENSION = 2400

/** Scales (width, height) to fit within `max` on the longest side, never enlarging. */
export function fitWithin(
  width: number,
  height: number,
  max = MAX_IMAGE_DIMENSION
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest <= max || longest === 0) return { width, height }
  const scale = max / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

/**
 * Returns a resized, metadata-free WebP (or JPEG where WebP encoding is unsupported, e.g. Safari),
 * or the original file if the browser cannot decode it — the server then decides.
 */
export async function prepareImageForUpload(file: File, quality = 0.85): Promise<File> {
  if (typeof window === "undefined" || typeof createImageBitmap !== "function") return file

  let bitmap: ImageBitmap | undefined
  try {
    // createImageBitmap applies EXIF orientation by default, so portraits stay upright.
    bitmap = await createImageBitmap(file)
    const size = fitWithin(bitmap.width, bitmap.height)
    const canvas = document.createElement("canvas")
    canvas.width = size.width
    canvas.height = size.height
    const context = canvas.getContext("2d")
    if (!context) return file
    context.drawImage(bitmap, 0, 0, size.width, size.height)

    let blob = await toBlob(canvas, "image/webp", quality)
    // Browsers that cannot encode WebP silently return PNG; JPEG is universally supported and smaller.
    if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", quality)
    if (!blob) return file

    const extension = blob.type === "image/webp" ? "webp" : "jpg"
    const name = `${file.name.replace(/\.[^.]+$/, "") || "photo"}.${extension}`
    return new File([blob], name, { type: blob.type, lastModified: Date.now() })
  } catch {
    return file
  } finally {
    bitmap?.close()
  }
}
