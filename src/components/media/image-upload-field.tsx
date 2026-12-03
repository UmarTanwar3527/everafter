"use client"

import { useId, useRef, useState } from "react"
import Image from "next/image"
import { cn } from "cn"
import { ImagePlusIcon, LoaderCircleIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { uploadImageAction } from "@/features/media/actions"
import { MAX_IMAGE_BYTES } from "@/features/media/image-validation"
import { prepareImageForUpload } from "@/lib/images/prepare-upload"
import { mediaUrl } from "@/lib/media"

interface ImageUploadFieldProps {
  id: string
  label: string
  description?: string
  /** Stored image reference (storage path or bundled site image), or null. */
  value: string | null
  onChange: (value: string | null) => void
  error?: string
  shape?: "cover" | "square" | "landscape"
  disabled?: boolean
}

const shapes = {
  cover: "aspect-[16/9]",
  // Capped near the size guests see it on wishlist cards, so an empty preview doesn't dominate the form.
  landscape: "aspect-[4/3] w-full max-w-md",
  square: "aspect-square max-w-48",
} as const

// HEIC/HEIF are accepted so iPhone photos can be picked; the browser converts them before upload.
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"

/**
 * Photo picker: resizes in the browser (and strips location metadata), uploads through a Server
 * Action that re-validates the file, then hands the stored path to the surrounding form.
 */
export function ImageUploadField({
  id,
  label,
  description,
  value,
  onChange,
  error,
  shape = "landscape",
  disabled = false,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const statusId = useId()
  const preview = mediaUrl(value)
  const message = uploadError ?? error

  async function handleFile(file: File | undefined) {
    if (!file) return
    setUploadError(null)
    setUploading(true)
    try {
      const prepared = await prepareImageForUpload(file)
      if (prepared.size > MAX_IMAGE_BYTES) {
        setUploadError("That photo is too large. Please choose one under 4 MB.")
        return
      }
      const formData = new FormData()
      formData.append("file", prepared)
      const result = await uploadImageAction(formData)
      if (!result.ok) {
        setUploadError(result.error.message)
        return
      }
      onChange(result.data.path)
    } catch {
      setUploadError("We couldn't upload that photo. Please check your connection and try again.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="grid gap-2">
      <p id={`${id}-label`} className="text-sm leading-none font-medium text-foreground">
        {label}
      </p>
      <div
        className={cn(
          "relative w-full overflow-hidden rounded-2xl border border-dashed border-input bg-champagne-soft",
          shapes[shape],
          message && "border-destructive"
        )}
      >
        {preview ? (
          <Image
            src={preview}
            alt=""
            fill
            sizes="(min-width: 768px) 480px, 100vw"
            className="object-cover"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 p-4 text-center text-muted-foreground">
            <ImagePlusIcon className="size-7" aria-hidden="true" />
            <span className="text-sm">No photo yet</span>
          </div>
        )}
        {uploading ? (
          <div className="absolute inset-0 flex items-center justify-center bg-espresso-deep/45 text-warm-white">
            <LoaderCircleIcon className="size-7 animate-spin" aria-hidden="true" />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          // The visible button is the control; the input itself is not a separate tab stop.
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-describedby={[description ? `${id}-description` : null, statusId]
            .filter(Boolean)
            .join(" ")}
          disabled={disabled || uploading}
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
          aria-describedby={[description ? `${id}-description` : null, statusId]
            .filter(Boolean)
            .join(" ")}
        >
          <ImagePlusIcon aria-hidden="true" />
          {uploading ? "Uploading…" : preview ? "Replace photo" : "Upload photo"}
        </Button>
        {value && !uploading ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(null)}
            aria-label={`Remove ${label.toLowerCase()}`}
          >
            <Trash2Icon aria-hidden="true" />
            Remove
          </Button>
        ) : null}
      </div>

      {description ? (
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      <p
        id={statusId}
        aria-live="polite"
        className={cn("text-sm", message ? "font-medium text-destructive" : "sr-only")}
      >
        {message ?? (uploading ? "Uploading photo…" : "")}
      </p>
    </div>
  )
}
