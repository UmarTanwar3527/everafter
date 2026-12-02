import Image from "next/image"

import { CardImagePlaceholder } from "@/components/wishlist/card-image-placeholder"
import { FundingProgress } from "@/components/wishlist/funding-progress"
import type { PublicWedding, PublicWishlistItem } from "@/features/weddings/public-view"
import { coupleNames } from "@/features/weddings/types"
import { formatWeddingDate } from "@/lib/dates"
import { mediaUrl } from "@/lib/media"
import { formatINR } from "@/lib/money"

/** The item a guest is giving to, with its progress (privacy settings already applied). */
export function ItemSummary({
  item,
  wedding,
}: {
  item: PublicWishlistItem
  wedding: PublicWedding
}) {
  const image = mediaUrl(item.imageUrl)
  const target = item.targetAmount ?? item.productPrice ?? 0
  const fundable = item.itemType === "cash" || item.allowContributions
  const date = formatWeddingDate(wedding.weddingDate)

  return (
    <aside
      aria-label="What you're giving to"
      className="overflow-hidden rounded-3xl border border-border bg-card shadow-soft lg:sticky lg:top-8"
    >
      <div className="relative aspect-[16/10] bg-champagne-soft">
        {image ? (
          <Image
            src={image}
            alt=""
            fill
            sizes="(min-width: 1024px) 420px, 100vw"
            className="object-cover"
          />
        ) : (
          <CardImagePlaceholder kind={item.itemType === "physical" ? "gift" : "dream"} />
        )}
      </div>
      <div className="grid gap-4 p-6">
        <div className="grid gap-1">
          <p className="eyebrow text-primary">
            For {coupleNames(wedding)}
            {date ? ` · ${date}` : ""}
          </p>
          <p className="font-heading text-3xl leading-tight">{item.title}</p>
          {item.itemType === "physical" && item.productPrice ? (
            <p className="text-sm text-muted-foreground">
              Gift price {formatINR(item.productPrice)}
            </p>
          ) : null}
        </div>
        {item.description ? (
          <p className="line-clamp-4 text-sm leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        ) : null}
        {fundable && target > 0 ? (
          <FundingProgress
            raised={item.raisedAmount}
            percent={item.fundedPercent ?? 0}
            target={target}
            contributors={item.contributorCount ?? undefined}
            showAmounts={wedding.showContributionAmounts}
          />
        ) : null}
      </div>
    </aside>
  )
}
