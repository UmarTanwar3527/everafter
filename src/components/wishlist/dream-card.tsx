import type { Route } from "next"
import Image from "next/image"
import Link from "next/link"
import { cn } from "cn"
import { SparklesIcon } from "lucide-react"

import { CardImagePlaceholder } from "@/components/wishlist/card-image-placeholder"
import { Badge } from "@/components/ui/badge"
import { FundingProgress } from "@/components/wishlist/funding-progress"
import type { SiteImage } from "@/config/images"
import { summariseFunding, type Paise } from "@/lib/money"

export interface DreamCardProps {
  title: string
  category?: string | null
  description?: string | null
  image: SiteImage | { src: string; alt: string } | null
  target: Paise
  /** Null when the couple keeps amounts private (pass `percent` instead). */
  raised: Paise | null
  percent?: number
  contributors?: number
  showAmounts?: boolean
  /** Marks illustrative content (marketing pages). */
  isSample?: boolean
  /** Call to action, e.g. a "Contribute" link. Omitted for previews. */
  action?: React.ReactNode
  /** Links the title to the item's own page (guest pages). */
  href?: Route
  className?: string
}

export function DreamCard({
  title,
  category,
  description,
  image,
  target,
  raised,
  percent,
  contributors,
  showAmounts,
  isSample = false,
  action,
  href,
  className,
}: DreamCardProps) {
  const isFullyFunded =
    raised === null ? (percent ?? 0) >= 100 : summariseFunding(target, raised).isFullyFunded

  return (
    <article
      className={cn(
        "group/dream flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft transition-shadow duration-300 hover:shadow-lift",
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
            className="object-cover transition-transform duration-700 ease-elegant group-hover/dream:scale-[1.03]"
            placeholder={typeof image.src === "string" ? "empty" : "blur"}
          />
        ) : (
          <CardImagePlaceholder kind="dream" />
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
        {isFullyFunded ? (
          <Badge variant="success" className="absolute bottom-4 left-4 bg-success-soft/95">
            <SparklesIcon aria-hidden="true" />
            Fully funded
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-6">
        <div className="grid gap-2">
          <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            Cash dream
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
        <FundingProgress
          raised={raised}
          percent={percent}
          target={target}
          contributors={contributors}
          showAmounts={showAmounts}
          className="mt-auto"
        />
        {action ? <div className="pt-1">{action}</div> : null}
      </div>
    </article>
  )
}
