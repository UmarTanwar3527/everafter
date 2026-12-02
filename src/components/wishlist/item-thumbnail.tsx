import Image from "next/image"
import { cn } from "cn"
import { GiftIcon, SparklesIcon } from "lucide-react"

import type { ItemType } from "@/features/wishlist/types"
import { mediaUrl } from "@/lib/media"

/** Small square photo for dashboard lists; decorative (the title is always next to it). */
export function ItemThumbnail({
  imageUrl,
  itemType,
  className,
}: {
  imageUrl: string | null
  itemType: ItemType
  className?: string
}) {
  const src = mediaUrl(imageUrl)
  const Icon = itemType === "physical" ? GiftIcon : SparklesIcon
  return (
    <div
      className={cn(
        "relative size-14 shrink-0 overflow-hidden rounded-xl bg-champagne-soft sm:size-16",
        className
      )}
    >
      {src ? (
        <Image src={src} alt="" fill sizes="64px" className="object-cover" />
      ) : (
        <div aria-hidden="true" className="flex size-full items-center justify-center">
          <Icon className="size-6 text-rosewood/70" strokeWidth={1.5} />
        </div>
      )}
    </div>
  )
}
