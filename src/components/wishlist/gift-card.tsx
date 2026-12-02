import type { Route } from "next"
import Image from "next/image"
import Link from "next/link"
import { cn } from "cn"
import { GiftIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { CardImagePlaceholder } from "@/components/wishlist/card-image-placeholder"
import type { SiteImage } from "@/config/images"
import type { GiftAvailability } from "@/features/wishlist/types"
import { formatINR, type Paise } from "@/lib/money"

export type { GiftAvailability }

const availability: Record<
  GiftAvailability,
  { label: string; variant: "success" | "default" | "soft" }
> = {
  available: { label: "Available", variant: "success" },
  reserved: { label: "Reserved by a guest", variant: "default" },
  purchased: { label: "Purchased", variant: "soft" },
}

export interface GiftCardProps {
  title: string
  category?: string | null
  description?: string | null
  image: SiteImage | { src: string; alt: string } | null
  price: Paise
  status: GiftAvailability
  isSample?: boolean
  action?: React.ReactNode
  /** Links the title to the item's own page (guest pages). */
  href?: Route
  className?: string
}

export function GiftCard({
  title,
  category,
  description,
  image,
  price,
  status,
  isSample = false,
  action,
  href,
  className,
}: GiftCardProps) {
  const state = availability[status]

  return (
    <article
      className={cn(
        "group/gift flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition-shadow duration-300 hover:shadow-lift",
        className
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-champagne-soft">
        {image ? (
          <Image
            src={image.src}
            alt={image.alt}
            fill
            sizes="(min-width: 1280px) 400px, (min-width: 768px) 45vw, 100vw"
            className="object-cover transition-transform duration-700 ease-elegant group-hover/gift:scale-[1.03]"
            placeholder={typeof image.src === "string" ? "empty" : "blur"}
          />
        ) : (
          <CardImagePlaceholder kind="gift" />
        )}
        <div className="absolute inset-x-4 top-4 flex flex-wrap items-center justify-between gap-2">
          {category ? (
            <Badge variant="soft" className="bg-warm-white/90 backdrop-blur-sm">
              {category}
            </Badge>
          ) : (
            <span />
          )}
          {isSample ? <Badge variant="sample">Sample</Badge> : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="grid gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            <GiftIcon className="size-3.5" aria-hidden="true" />
            Physical gift
          </p>
          <h3 className="text-2xl leading-tight">
            {href ? (
              <Link
                href={href}
                className="rounded-sm decoration-rosewood/50 underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
              >
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
          {description ? (
            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg font-semibold text-foreground">{formatINR(price)}</p>
          <Badge variant={state.variant}>{state.label}</Badge>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Bought from the retailer&rsquo;s website — not paid through EverAfter.
        </p>
        {action ? <div className="pt-1">{action}</div> : null}
      </div>
    </article>
  )
}
