import Image from "next/image"
import Link from "next/link"
import { ArrowLeftIcon, ExternalLinkIcon, GiftIcon, SparklesIcon } from "lucide-react"

import { TrackEvent } from "@/components/analytics/track-event"
import { SharePanel } from "@/components/dashboard/share-panel"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { BlessingsWall } from "@/components/wedding/blessings-wall"
import { GuestItemActions } from "@/components/wedding/guest-item-actions"
import { CardImagePlaceholder } from "@/components/wishlist/card-image-placeholder"
import { FundingProgress } from "@/components/wishlist/funding-progress"
import { siteConfig } from "@/config/site"
import type {
  PublicBlessing,
  PublicWeddingView,
  PublicWishlistItem,
} from "@/features/weddings/public-view"
import { coupleNames, dreamPath, publicWeddingPath } from "@/features/weddings/types"
import { mediaUrl } from "@/lib/media"
import { formatINR } from "@/lib/money"

/** One wish on its own page (pure view; the page loads the data). */
export function DreamDetail({
  view,
  item,
  blessings,
  paymentsOpen: open,
}: {
  view: PublicWeddingView
  item: PublicWishlistItem
  blessings: PublicBlessing[]
  paymentsOpen: boolean
}) {
  const { wedding } = view
  const names = coupleNames(wedding)
  const image = mediaUrl(item.imageUrl)
  const isGift = item.itemType === "physical"
  const fundable = item.itemType === "cash" || item.allowContributions
  const target = item.targetAmount ?? item.productPrice ?? 0
  const pageUrl = new URL(dreamPath(wedding.slug, item.id), siteConfig.url).toString()

  return (
    <article className="pt-16">
      <div className="bg-espresso pt-10 pb-24">
        <Container>
          <Link
            href={publicWeddingPath(wedding.slug)}
            className="inline-flex items-center gap-2 text-sm text-warm-white/85 underline-offset-4 hover:text-warm-white hover:underline"
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
            {names}&rsquo;s wedding page
          </Link>
        </Container>
      </div>

      <Container className="-mt-16 pb-16 sm:pb-24">
        <div className="grid gap-8 overflow-hidden rounded-3xl border border-border bg-card shadow-lift lg:grid-cols-[1.1fr_1fr]">
          <div className="relative aspect-[4/3] bg-champagne-soft lg:aspect-auto lg:min-h-[30rem]">
            {image ? (
              <Image
                src={image}
                alt=""
                fill
                preload
                sizes="(min-width: 1024px) 55vw, 100vw"
                className="object-cover"
              />
            ) : (
              <CardImagePlaceholder kind={isGift ? "gift" : "dream"} />
            )}
          </div>

          <div className="flex flex-col gap-6 p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="soft">
                {isGift ? <GiftIcon aria-hidden="true" /> : <SparklesIcon aria-hidden="true" />}
                {isGift ? "Physical gift" : "Cash dream"}
              </Badge>
              {item.categoryName ? <Badge variant="outline">{item.categoryName}</Badge> : null}
            </div>
            <div className="grid gap-3">
              <p className="eyebrow text-primary">A wish from {names}</p>
              <h1 className="text-4xl leading-tight sm:text-5xl">{item.title}</h1>
            </div>
            {item.description ? (
              <p className="text-lg leading-relaxed whitespace-pre-line text-muted-foreground">
                {item.description}
              </p>
            ) : null}

            {isGift ? (
              <div className="grid gap-2">
                <p className="text-2xl font-semibold">{formatINR(item.productPrice ?? 0)}</p>
                <p className="text-sm text-muted-foreground">
                  Bought from the retailer&rsquo;s website — not paid through EverAfter. Reserve it
                  first so nobody else buys the same gift.
                </p>
                {item.externalUrl && item.availability === "available" ? (
                  <a
                    href={item.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    View it on the retailer&rsquo;s website
                    <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ) : null}
              </div>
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

            <div className="mt-auto grid gap-4">
              <GuestItemActions item={item} paymentsOpen={open} size="lg" />
            </div>
          </div>
        </div>

        {blessings.length > 0 ? (
          <div className="mt-16 sm:mt-24">
            <BlessingsWall
              blessings={blessings}
              showItemTitle={false}
              heading={`Blessings towards ${item.title}`}
            />
          </div>
        ) : null}

        <section
          aria-labelledby="share-heading"
          className="mx-auto mt-16 grid max-w-md gap-4 text-center sm:mt-24"
        >
          <h2 id="share-heading" className="text-2xl">
            Share this wish
          </h2>
          <SharePanel url={pageUrl} coupleNames={names} from="guest" />
        </section>
      </Container>
      <TrackEvent
        event="dream_viewed"
        properties={{ wedding_id: wedding.id, item_id: item.id, item_type: item.itemType }}
      />
    </article>
  )
}
