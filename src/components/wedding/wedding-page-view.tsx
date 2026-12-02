import type { Route } from "next"
import Image from "next/image"
import { CalendarHeartIcon, HeartIcon, MapPinIcon } from "lucide-react"

import { Container } from "@/components/layout/container"
import { BlessingsWall } from "@/components/wedding/blessings-wall"
import { DreamCard } from "@/components/wishlist/dream-card"
import { GiftCard } from "@/components/wishlist/gift-card"
import type {
  PublicBlessing,
  PublicWeddingView,
  PublicWishlistItem,
} from "@/features/weddings/public-view"
import { coupleNames } from "@/features/weddings/types"
import { formatWeddingDate } from "@/lib/dates"
import { mediaUrl } from "@/lib/media"

interface WeddingPageViewProps {
  view: PublicWeddingView
  /** Verified blessings, already filtered by the couple's privacy settings. */
  blessings?: PublicBlessing[]
  /** Call to action for an item (guest pages: contribute / reserve). Omitted in the couple's preview. */
  itemAction?: (item: PublicWishlistItem) => React.ReactNode
  /** Link from each card to the item's own page (guest pages only). */
  itemHref?: (item: PublicWishlistItem) => Route
  /** Extra content for the closing section, e.g. share buttons. */
  closing?: React.ReactNode
}

function itemImage(item: PublicWishlistItem) {
  const src = mediaUrl(item.imageUrl)
  return src ? { src, alt: "" } : null
}

function WishlistCard({
  item,
  showAmounts,
  action,
  href,
}: {
  item: PublicWishlistItem
  showAmounts: boolean
  action?: React.ReactNode
  href?: Route
}) {
  if (item.itemType === "physical") {
    return (
      <GiftCard
        title={item.title}
        category={item.categoryName}
        description={item.description}
        image={itemImage(item)}
        price={item.productPrice ?? 0}
        status={item.availability ?? "available"}
        action={action}
        href={href}
      />
    )
  }
  return (
    <DreamCard
      title={item.title}
      category={item.categoryName}
      description={item.description}
      image={itemImage(item)}
      target={item.targetAmount ?? 0}
      raised={item.raisedAmount}
      percent={item.fundedPercent ?? 0}
      contributors={item.contributorCount ?? undefined}
      showAmounts={showAmounts}
      action={action}
      href={href}
    />
  )
}

/**
 * The couple's wedding page as guests see it. Data arrives with privacy settings already applied by
 * the database, so this component cannot reveal more than the couple allows.
 */
export function WeddingPageView({
  view,
  blessings = [],
  itemAction,
  itemHref,
  closing,
}: WeddingPageViewProps) {
  const { wedding, items } = view
  const names = coupleNames(wedding)
  const title = wedding.title?.trim() || names
  const cover = mediaUrl(wedding.coverImage)
  const portrait = mediaUrl(wedding.profileImage)
  const date = formatWeddingDate(wedding.weddingDate)
  const place = [wedding.venue, wedding.city].filter(Boolean).join(", ")

  return (
    <article className="bg-background">
      {/* Hero */}
      <header className="relative isolate overflow-hidden bg-espresso">
        {cover ? (
          <Image src={cover} alt="" fill preload sizes="100vw" className="-z-10 object-cover" />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-br from-rosewood-deep via-espresso to-espresso-deep"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-espresso-deep/90 via-espresso-deep/55 to-espresso-deep/65"
        />
        <Container className="flex min-h-[28rem] flex-col items-center justify-end gap-6 py-16 text-center sm:min-h-[34rem] sm:py-20">
          {portrait ? (
            <div className="relative size-28 overflow-hidden rounded-full border-4 border-warm-white/80 shadow-lift sm:size-32">
              <Image src={portrait} alt={`${names}`} fill sizes="128px" className="object-cover" />
            </div>
          ) : null}
          <p className="eyebrow text-champagne">The wedding of</p>
          <h1 className="max-w-4xl text-5xl leading-[1.05] text-balance text-warm-white sm:text-6xl lg:text-7xl">
            {title}
          </h1>
          {date || place ? (
            <p className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-warm-white/90">
              {date ? (
                <span className="inline-flex items-center gap-2">
                  <CalendarHeartIcon className="size-4 text-champagne" aria-hidden="true" />
                  {date}
                </span>
              ) : null}
              {wedding.city ? (
                <span className="inline-flex items-center gap-2">
                  <MapPinIcon className="size-4 text-champagne" aria-hidden="true" />
                  {wedding.city}
                </span>
              ) : null}
            </p>
          ) : null}
          {wedding.welcomeMessage ? (
            <p className="max-w-2xl font-editorial text-2xl leading-snug text-warm-white italic sm:text-3xl">
              {wedding.welcomeMessage}
            </p>
          ) : null}
        </Container>
      </header>

      {/* Story */}
      {wedding.story ? (
        <section aria-labelledby="story-heading" className="py-16 sm:py-24">
          <Container size="narrow" className="flex flex-col items-center gap-5 text-center">
            <p className="eyebrow text-primary">Our story</p>
            <h2 id="story-heading" className="sr-only">
              Our story
            </h2>
            <p className="text-lg leading-relaxed whitespace-pre-line text-muted-foreground sm:text-xl">
              {wedding.story}
            </p>
          </Container>
        </section>
      ) : null}

      {/* Details */}
      {date || place ? (
        <section aria-labelledby="details-heading" className="bg-warm-white py-14 sm:py-16">
          <Container size="narrow">
            <h2 id="details-heading" className="mb-8 text-center text-3xl">
              Celebrate with us
            </h2>
            <dl className="grid gap-6 text-center sm:grid-cols-2">
              {date ? (
                <div className="grid gap-1">
                  <dt className="eyebrow text-primary">When</dt>
                  <dd className="font-heading text-2xl">{date}</dd>
                </div>
              ) : null}
              {place ? (
                <div className="grid gap-1">
                  <dt className="eyebrow text-primary">Where</dt>
                  <dd className="font-heading text-2xl">{place}</dd>
                </div>
              ) : null}
            </dl>
          </Container>
        </section>
      ) : null}

      {/* Wishlist */}
      <section aria-labelledby="wishlist-heading" className="py-16 sm:py-24">
        <Container>
          <div className="mx-auto mb-12 flex max-w-2xl flex-col items-center gap-4 text-center">
            <p className="eyebrow text-primary">Our wishlist</p>
            <h2 id="wishlist-heading" className="text-4xl leading-tight sm:text-5xl">
              Dreams you can be part of
            </h2>
            <p className="text-muted-foreground">
              Contribute any amount towards a dream, or choose a gift from our list.
            </p>
          </div>
          {items.length > 0 ? (
            <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => (
                <li key={item.id}>
                  <WishlistCard
                    item={item}
                    showAmounts={wedding.showContributionAmounts}
                    action={itemAction?.(item)}
                    href={itemHref?.(item)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mx-auto max-w-md rounded-2xl border border-dashed border-espresso/25 p-10 text-center text-muted-foreground">
              The wishlist is still being prepared. Please check back soon.
            </p>
          )}
        </Container>
      </section>

      {/* Blessings (only what the couple chose to show) */}
      {blessings.length > 0 ? (
        <div className="bg-warm-white py-16 sm:py-24">
          <Container>
            <BlessingsWall blessings={blessings} />
          </Container>
        </div>
      ) : null}

      {/* Closing */}
      <section aria-labelledby="closing-heading" className="bg-champagne-soft py-16 sm:py-24">
        <Container size="narrow" className="flex flex-col items-center gap-6 text-center">
          <HeartIcon className="size-8 text-rosewood" aria-hidden="true" />
          <h2
            id="closing-heading"
            className="font-editorial text-4xl leading-snug font-medium text-espresso italic sm:text-5xl"
          >
            Your love and blessings mean the world to us.
          </h2>
          <p className="text-muted-foreground">With love, {names}</p>
          {closing}
        </Container>
      </section>
    </article>
  )
}
