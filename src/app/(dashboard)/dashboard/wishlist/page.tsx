import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { GiftIcon, PlusIcon, SparklesIcon } from "lucide-react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { WishlistManager } from "@/components/wishlist/wishlist-manager"
import { requireWedding } from "@/features/weddings/access"
import { getDashboardWishlist } from "@/features/wishlist/queries"

export const metadata: Metadata = { title: "Wishlist" }

function AddButtons() {
  return (
    <>
      <Button asChild>
        <Link href="/dashboard/wishlist/new?type=cash">
          <SparklesIcon aria-hidden="true" />
          Add a dream
        </Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/dashboard/wishlist/new?type=physical">
          <GiftIcon aria-hidden="true" />
          Add a gift
        </Link>
      </Button>
    </>
  )
}

export default function WishlistPage() {
  return (
    <>
      <PageHeader
        eyebrow="Wishlist"
        title="Your wishlist"
        description="Arrange items in the order guests should see them. Items with contributions or reservations can be archived but never deleted."
        actions={<AddButtons />}
      />
      <Suspense fallback={<DashboardSkeleton rows={4} />}>
        <WishlistItems />
      </Suspense>
    </>
  )
}

async function WishlistItems() {
  const { wedding } = await requireWedding("/dashboard/wishlist")
  const items = await getDashboardWishlist(wedding.id)

  if (items.length === 0) {
    return (
      <EmptyState
        icon={PlusIcon}
        title="Your wishlist is empty"
        description="Start with a dream guests can contribute towards together, or a gift they can reserve and buy."
        action={<AddButtons />}
      />
    )
  }

  return <WishlistManager items={items} />
}
