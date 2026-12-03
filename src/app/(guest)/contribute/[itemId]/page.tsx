import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"

import { ContributionFlow } from "@/components/contribution/contribution-flow"
import { GuestFlowSkeleton } from "@/components/contribution/guest-flow-skeleton"
import { ItemSummary } from "@/components/contribution/item-summary"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import {
  getContributionLimits,
  getPublicItemSlug,
  getPublicWeddingView,
  type ContributionClosedReason,
} from "@/features/weddings/public-queries"
import { coupleNames, publicWeddingPath } from "@/features/weddings/types"
import { getGuestFeeBps, getPaymentMode } from "@/lib/payments/config"

export const metadata: Metadata = { title: "Contribute" }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const CLOSED_COPY: Record<
  ContributionClosedReason | "payments_off",
  { title: string; body: string }
> = {
  payments_off: {
    title: "Online contributions open soon",
    body: "EverAfter is finishing its payment set-up. Please check back shortly — the couple's wishlist will be waiting.",
  },
  fully_funded: {
    title: "This dream is fully funded",
    body: "Thanks to family and friends, this dream is complete. You could choose another dream or gift from their wishlist.",
  },
  closed: {
    title: "Not taking contributions right now",
    body: "The couple has paused contributions to this item. Have a look at the rest of their wishlist.",
  },
  item_unavailable: {
    title: "This item isn't available",
    body: "It may have been removed from the wishlist.",
  },
}

export default function ContributePage({ params }: PageProps<"/contribute/[itemId]">) {
  return (
    <Container className="max-w-5xl">
      <Suspense fallback={<GuestFlowSkeleton />}>
        <Contribute params={params} />
      </Suspense>
    </Container>
  )
}

async function Contribute({ params }: { params: PageProps<"/contribute/[itemId]">["params"] }) {
  const { itemId } = await params
  if (!UUID.test(itemId)) notFound()
  const slug = await getPublicItemSlug(itemId)
  const view = slug ? await getPublicWeddingView(slug) : null
  const item = view?.items.find((entry) => entry.id === itemId)
  if (!view || !item) notFound()

  const { wedding } = view
  const names = coupleNames(wedding)
  const mode = getPaymentMode()
  const limits = mode === "disabled" ? null : await getContributionLimits(itemId)
  const closed: keyof typeof CLOSED_COPY | null =
    mode === "disabled" ? "payments_off" : limits && !limits.accepts ? limits.reason : null

  return (
    <div className="grid gap-8">
      <Link
        href={publicWeddingPath(wedding.slug)}
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to {names}&rsquo;s wishlist
      </Link>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <ItemSummary item={item} wedding={wedding} />

        <div className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
          <h1 className="sr-only">Contribute to {item.title}</h1>
          {closed || !limits?.accepts || mode === "disabled" ? (
            <div className="grid gap-4 text-center">
              <p className="font-heading text-2xl">{CLOSED_COPY[closed ?? "closed"].title}</p>
              <p className="text-muted-foreground">{CLOSED_COPY[closed ?? "closed"].body}</p>
              <Button asChild variant="outline" className="mx-auto">
                <Link href={publicWeddingPath(wedding.slug)}>See the wishlist</Link>
              </Button>
            </div>
          ) : (
            <ContributionFlow
              item={{ id: item.id, title: item.title, itemType: item.itemType }}
              wedding={{
                id: wedding.id,
                names,
                allowAnonymous: wedding.allowAnonymous,
                showGuestMessages: wedding.showGuestMessages,
                showContributorNames: wedding.showContributorNames,
              }}
              limits={{ min: limits.min, max: limits.max }}
              suggestedAmounts={item.suggestedAmounts}
              mode={mode}
              feeBps={getGuestFeeBps()}
            />
          )}
        </div>
      </div>
    </div>
  )
}
