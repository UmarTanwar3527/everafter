import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ExternalLinkIcon, GiftIcon, PencilIcon } from "lucide-react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { EmptyState } from "@/components/dashboard/empty-state"
import { GiftReservationControls } from "@/components/dashboard/gift-reservation-controls"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ItemThumbnail } from "@/components/wishlist/item-thumbnail"
import { requireWedding } from "@/features/weddings/access"
import { getGiftReservations, type ReservationRecord } from "@/features/weddings/queries"
import { getDashboardWishlist } from "@/features/wishlist/queries"
import type { DashboardItem } from "@/features/wishlist/types"
import { formatDateTime, formatShortDate } from "@/lib/dates"
import { formatINR } from "@/lib/money"

export const metadata: Metadata = { title: "Gifts" }

const reservationLabels = {
  reserved: "Reserved",
  purchased: "Purchased (guest-confirmed)",
  cancelled: "Cancelled",
  expired: "Expired",
} as const

export default function GiftsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Gifts"
        title="Physical gifts"
        description="See which gifts guests have reserved. Guests buy gifts from the retailer; purchases are confirmed by the guest, not verified by EverAfter."
        actions={
          <Button asChild>
            <Link href="/dashboard/wishlist/new?type=physical">
              <GiftIcon aria-hidden="true" />
              Add a gift
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<DashboardSkeleton rows={3} />}>
        <Gifts />
      </Suspense>
    </>
  )
}

function GiftRow({
  gift,
  reservations,
}: {
  gift: DashboardItem
  reservations: ReservationRecord[]
}) {
  // Availability comes from the database, which already treats expired reservations as available.
  const active =
    gift.availability === "reserved" || gift.availability === "purchased"
      ? reservations.find((reservation) => reservation.status === gift.availability)
      : undefined
  return (
    <li className="grid gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <ItemThumbnail imageUrl={gift.imageUrl} itemType="physical" />
          <div className="grid min-w-0 grid-cols-1 gap-1">
            <p className="truncate font-heading text-lg">{gift.title}</p>
            <p className="text-sm text-muted-foreground">
              {gift.productPrice ? formatINR(gift.productPrice) : null}
              {gift.allowReservation ? null : " · Reservations off"}
              {gift.status === "archived" ? " · Archived" : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {gift.availability === "available" || !gift.availability ? (
            <Badge variant="success">Available</Badge>
          ) : (
            <Badge>{gift.availability === "reserved" ? "Reserved" : "Purchased"}</Badge>
          )}
          {gift.externalUrl ? (
            <Button asChild variant="ghost" size="sm">
              <a href={gift.externalUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon aria-hidden="true" />
                Shop link
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </Button>
          ) : null}
          <Button asChild variant="outline" size="sm">
            <Link href={`/dashboard/wishlist/${gift.id}/edit`}>
              <PencilIcon aria-hidden="true" />
              Edit
            </Link>
          </Button>
        </div>
      </div>

      {active && (active.status === "reserved" || active.status === "purchased") ? (
        <div className="grid gap-3 rounded-xl bg-champagne-soft px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <p className="min-w-0 text-sm">
            <span className="font-medium">{active.guestName}</span> ({active.guestEmail}) ·{" "}
            {reservationLabels[active.status]}
            {active.status === "reserved"
              ? ` · held until ${formatShortDate(active.expiresAt)}`
              : active.purchasedAt
                ? ` · ${formatDateTime(active.purchasedAt)}`
                : null}
          </p>
          <GiftReservationControls
            reservationId={active.id}
            status={active.status}
            guestName={active.guestName}
          />
        </div>
      ) : null}

      {reservations.length > (active ? 1 : 0) ? (
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">Reservation history</summary>
          <ul className="mt-2 grid gap-1">
            {reservations
              .filter((reservation) => reservation !== active)
              .map((reservation) => (
                <li key={reservation.id}>
                  {reservation.guestName} · {reservationLabels[reservation.status]} ·{" "}
                  {formatShortDate(reservation.createdAt)}
                </li>
              ))}
          </ul>
        </details>
      ) : null}
    </li>
  )
}

async function Gifts() {
  const { wedding } = await requireWedding("/dashboard/gifts")
  const [items, reservations] = await Promise.all([
    getDashboardWishlist(wedding.id),
    getGiftReservations(wedding.id),
  ])
  const gifts = items.filter((item) => item.itemType === "physical")

  if (gifts.length === 0) {
    return (
      <EmptyState
        icon={GiftIcon}
        title="No physical gifts yet"
        description="Add things you'd love — a coffee machine, a camera, a sofa — and guests can reserve them so nothing is bought twice."
        action={
          <Button asChild>
            <Link href="/dashboard/wishlist/new?type=physical">Add a gift</Link>
          </Button>
        }
      />
    )
  }

  return (
    <ul className="grid grid-cols-1 gap-3">
      {gifts.map((gift) => (
        <GiftRow
          key={gift.id}
          gift={gift}
          reservations={reservations.filter((reservation) => reservation.itemId === gift.id)}
        />
      ))}
    </ul>
  )
}
