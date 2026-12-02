import Link from "next/link"
import { GiftIcon, HandHeartIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { PublicWishlistItem } from "@/features/weddings/public-view"
import { contributePath, reservePath } from "@/features/weddings/types"

export interface GuestItemState {
  /** Guests can pay into this item right now (cash dream, or gift that accepts cash). */
  canContribute: boolean
  canReserve: boolean
  /** Why neither action is offered, in the guest's words. */
  note: string | null
}

/** What a guest can do with an item, from data the database has already filtered for privacy. */
export function guestItemState(item: PublicWishlistItem, paymentsOpen: boolean): GuestItemState {
  const fundable = item.itemType === "cash" || item.allowContributions
  const fullyFunded = (item.fundedPercent ?? 0) >= 100 && !item.allowOverfunding
  const completed = item.status === "completed"

  if (item.itemType === "physical") {
    const available = item.availability === "available"
    const canReserve = available && item.allowReservation && !completed
    const canContribute = fundable && paymentsOpen && available && !fullyFunded && !completed
    let note: string | null = null
    if (!canReserve && !canContribute) {
      note =
        item.availability === "purchased"
          ? "Already bought by a guest"
          : item.availability === "reserved"
            ? "Reserved by a guest"
            : completed
              ? "No longer needed"
              : fundable && !paymentsOpen
                ? "Contributions open soon"
                : "Buy it from the retailer's website"
    }
    return { canContribute, canReserve, note }
  }

  if (!item.allowContributions || completed) {
    return { canContribute: false, canReserve: false, note: "Not taking contributions" }
  }
  if (fullyFunded)
    return { canContribute: false, canReserve: false, note: "Fully funded — thank you!" }
  if (!paymentsOpen) {
    return { canContribute: false, canReserve: false, note: "Contributions open soon" }
  }
  return { canContribute: true, canReserve: false, note: null }
}

/** Contribute / Reserve buttons for a wishlist card or a dream page. */
export function GuestItemActions({
  item,
  paymentsOpen,
  size = "default",
}: {
  item: PublicWishlistItem
  paymentsOpen: boolean
  size?: "default" | "lg"
}) {
  const state = guestItemState(item, paymentsOpen)

  if (!state.canContribute && !state.canReserve) {
    return <p className="text-sm font-medium text-muted-foreground">{state.note}</p>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {state.canReserve ? (
        <Button asChild size={size}>
          <Link href={reservePath(item.id)}>
            <GiftIcon aria-hidden="true" />
            Reserve this gift
            <span className="sr-only">: {item.title}</span>
          </Link>
        </Button>
      ) : null}
      {state.canContribute ? (
        <Button asChild size={size} variant={state.canReserve ? "outline" : "default"}>
          <Link href={contributePath(item.id)}>
            <HandHeartIcon aria-hidden="true" />
            {item.itemType === "physical" ? "Contribute towards it" : "Contribute"}
            <span className="sr-only">: {item.title}</span>
          </Link>
        </Button>
      ) : null}
    </div>
  )
}
