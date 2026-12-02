import Image from "next/image"
import Link from "next/link"
import { ExternalLinkIcon } from "lucide-react"

import { ReservationActions } from "@/components/gifts/reservation-actions"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CardImagePlaceholder } from "@/components/wishlist/card-image-placeholder"
import type { GuestReservation } from "@/features/reservations/service"
import { coupleNames, publicWeddingPath, reservePath } from "@/features/weddings/types"
import { formatDateTime, formatShortDate } from "@/lib/dates"
import { mediaUrl } from "@/lib/media"
import { formatINR } from "@/lib/money"

const STATUS_BADGE: Record<
  GuestReservation["status"],
  { label: string; variant: "success" | "default" | "outline" | "soft" }
> = {
  reserved: { label: "Reserved for you", variant: "success" },
  purchased: { label: "Bought (confirmed by you)", variant: "soft" },
  cancelled: { label: "Released", variant: "outline" },
  expired: { label: "Hold ended", variant: "outline" },
}

/** A guest's reservation, reached through their secret link (pure view). */
export function ReservationView({
  reservation,
  token,
  isNew,
}: {
  reservation: GuestReservation
  token: string
  isNew: boolean
}) {
  const names = coupleNames(reservation.wedding)
  const image = mediaUrl(reservation.item.imageUrl)
  const status = STATUS_BADGE[reservation.status]
  const active = reservation.status === "reserved"

  return (
    <div className="grid gap-6">
      {isNew && active ? (
        <Alert variant="success" title="It's yours to buy">
          We&rsquo;ve reserved {reservation.item.title} for you and emailed you this link. Keep it
          private — anyone with it can update this reservation.
        </Alert>
      ) : null}

      <article className="overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
        <div className="relative aspect-[16/8] bg-champagne-soft">
          {image ? (
            <Image
              src={image}
              alt=""
              fill
              sizes="(min-width: 768px) 720px, 100vw"
              className="object-cover"
            />
          ) : (
            <CardImagePlaceholder kind="gift" />
          )}
        </div>
        <div className="grid gap-6 p-6 sm:p-10">
          <div className="grid gap-2">
            <Badge variant={status.variant}>{status.label}</Badge>
            <p className="eyebrow text-primary">A gift for {names}</p>
            <h1 className="text-4xl leading-tight">{reservation.item.title}</h1>
            {reservation.item.price ? (
              <p className="text-lg font-semibold">{formatINR(reservation.item.price)}</p>
            ) : null}
          </div>

          <p className="text-muted-foreground">
            {reservation.status === "reserved"
              ? `Reserved by ${reservation.guestName} until ${formatShortDate(reservation.expiresAt)}. Buy it from the retailer, then mark it as bought here.`
              : reservation.status === "purchased"
                ? `Thank you, ${reservation.guestName}! You marked this gift as bought${reservation.purchasedAt ? ` on ${formatDateTime(reservation.purchasedAt)}` : ""}. ${names} have been told.`
                : reservation.status === "cancelled"
                  ? "You released this gift, so other guests can choose it."
                  : "Your hold on this gift has ended. If you've already bought it, you can still mark it as bought — as long as nobody else has reserved it since."}
          </p>

          {active && reservation.item.externalUrl ? (
            <Button asChild size="lg" variant="outline" className="w-fit">
              <a
                href={reservation.item.externalUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                Buy from the retailer
                <ExternalLinkIcon aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </Button>
          ) : null}

          <ReservationActions
            token={token}
            canPurchase={reservation.status === "reserved" || reservation.status === "expired"}
            canCancel={reservation.status === "reserved"}
            canExtend={reservation.canExtend}
          />

          <p className="border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
            EverAfter doesn&rsquo;t sell or deliver gifts and isn&rsquo;t connected to the retailer,
            so purchases are confirmed by you, not verified by us.
          </p>
        </div>
      </article>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild variant="ghost">
          <Link href={publicWeddingPath(reservation.wedding.slug)}>
            Back to {names}&rsquo;s wishlist
          </Link>
        </Button>
        {reservation.status === "cancelled" ? (
          <Button asChild variant="ghost">
            <Link href={reservePath(reservation.item.id)}>Reserve it again</Link>
          </Button>
        ) : null}
      </div>
    </div>
  )
}
