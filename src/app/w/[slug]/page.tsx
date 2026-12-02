import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { FlagIcon } from "lucide-react"

import { TrackEvent } from "@/components/analytics/track-event"
import { SharePanel } from "@/components/dashboard/share-panel"
import { GuestItemActions } from "@/components/wedding/guest-item-actions"
import { WeddingPageView } from "@/components/wedding/wedding-page-view"
import { WeddingPageSkeleton } from "@/components/wedding/wedding-page-skeleton"
import { getPublicBlessings, getPublicWeddingView } from "@/features/weddings/public-queries"
import { publicWeddingUrl } from "@/features/weddings/share"
import { isValidSlug } from "@/features/weddings/slug"
import { coupleNames, dreamPath } from "@/features/weddings/types"
import { weddingJsonLd } from "@/features/weddings/structured-data"
import { paymentsOpen } from "@/lib/payments/config"

/**
 * Public wedding page (guests, no account). Data is cached per wedding and refreshed on every couple
 * edit and every verified payment (features/weddings/cache.ts). Drafts, private and suspended pages are
 * indistinguishable from pages that don't exist.
 */

async function loadView(params: PageProps<"/w/[slug]">["params"]) {
  const { slug } = await params
  const normalised = slug.trim().toLowerCase()
  if (!isValidSlug(normalised)) return null
  return getPublicWeddingView(normalised)
}

export async function generateMetadata({ params }: PageProps<"/w/[slug]">): Promise<Metadata> {
  const view = await loadView(params)
  if (!view) return { title: "Wedding page not found", robots: { index: false, follow: false } }

  const { wedding } = view
  const names = coupleNames(wedding)
  const title = wedding.title?.trim() || `${names} — wedding wishlist`
  const description =
    wedding.welcomeMessage ?? `${names} are getting married. Be part of their dreams.`

  return {
    title: { absolute: `${title} · EverAfter` },
    description,
    // Pages are kept out of search engines unless the couple opts in (brief §25).
    robots: wedding.allowSearchIndexing
      ? { index: true, follow: true }
      : { index: false, follow: false },
    alternates: { canonical: `/w/${wedding.slug}` },
    openGraph: { title, description, type: "website", url: `/w/${wedding.slug}` },
    twitter: { card: "summary_large_image", title, description },
  }
}

export default function PublicWeddingPage({ params }: PageProps<"/w/[slug]">) {
  return (
    <Suspense fallback={<WeddingPageSkeleton />}>
      <PublicWedding params={params} />
    </Suspense>
  )
}

async function PublicWedding({ params }: { params: PageProps<"/w/[slug]">["params"] }) {
  const view = await loadView(params)
  if (!view) notFound()

  const { wedding } = view
  const blessings = await getPublicBlessings(wedding.id)
  const open = paymentsOpen()
  const names = coupleNames(wedding)

  return (
    <>
      <WeddingPageView
        view={view}
        blessings={blessings}
        itemHref={(item) => dreamPath(wedding.slug, item.id)}
        itemAction={(item) => <GuestItemActions item={item} paymentsOpen={open} />}
        closing={
          <div className="grid w-full max-w-md gap-6">
            <SharePanel url={publicWeddingUrl(wedding.slug)} coupleNames={names} from="guest" />
            <p className="text-sm text-muted-foreground">
              <Link
                href={`/w/${wedding.slug}/report`}
                className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
              >
                <FlagIcon className="size-3.5" aria-hidden="true" />
                Report this page
              </Link>
            </p>
          </div>
        }
      />
      {wedding.allowSearchIndexing ? (
        <script
          type="application/ld+json"
          // JSON-LD is generated from escaped data (see weddingJsonLd).
          dangerouslySetInnerHTML={{ __html: weddingJsonLd(wedding) }}
        />
      ) : null}
      <TrackEvent event="wedding_page_viewed" properties={{ wedding_id: wedding.id }} />
    </>
  )
}
