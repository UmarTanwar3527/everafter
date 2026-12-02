import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"

import { GuestFlowSkeleton } from "@/components/contribution/guest-flow-skeleton"
import { ItemSummary } from "@/components/contribution/item-summary"
import { ReserveForm } from "@/components/gifts/reserve-form"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { getPublicItemSlug, getPublicWeddingView } from "@/features/weddings/public-queries"
import { coupleNames, publicWeddingPath } from "@/features/weddings/types"

export const metadata: Metadata = { title: "Reserve a gift" }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export default function ReservePage({ params }: PageProps<"/reserve/[itemId]">) {
  return (
    <Container className="max-w-5xl">
      <Suspense fallback={<GuestFlowSkeleton />}>
        <Reserve params={params} />
      </Suspense>
    </Container>
  )
}

async function Reserve({ params }: { params: PageProps<"/reserve/[itemId]">["params"] }) {
  const { itemId } = await params
  if (!UUID.test(itemId)) notFound()
  const slug = await getPublicItemSlug(itemId)
  const view = slug ? await getPublicWeddingView(slug) : null
  const item = view?.items.find((entry) => entry.id === itemId)
  if (!view || !item || item.itemType !== "physical") notFound()

  const names = coupleNames(view.wedding)
  const reservable =
    item.allowReservation && item.availability === "available" && item.status === "active"

  return (
    <div className="grid gap-8">
      <Link
        href={publicWeddingPath(view.wedding.slug)}
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to {names}&rsquo;s wishlist
      </Link>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <ItemSummary item={item} wedding={view.wedding} />
        <div className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
          <h1 className="mb-6 font-heading text-3xl">Reserve {item.title}</h1>
          {reservable ? (
            <ReserveForm itemId={item.id} coupleNames={names} />
          ) : (
            <div className="grid gap-4">
              <p className="text-muted-foreground">
                {item.availability === "purchased"
                  ? "Another guest has already bought this gift."
                  : item.availability === "reserved"
                    ? "Another guest has reserved this gift. If they don't buy it, it will become available again."
                    : "This gift can't be reserved right now."}
              </p>
              <Button asChild variant="outline" className="w-fit">
                <Link href={publicWeddingPath(view.wedding.slug)}>Choose another gift</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
