import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { SharePanel } from "@/components/dashboard/share-panel"
import { WeddingPageView } from "@/components/wedding/wedding-page-view"
import { getPublicWeddingView } from "@/features/weddings/queries"
import { publicWeddingUrl } from "@/features/weddings/share"
import { isValidSlug } from "@/features/weddings/slug"
import { coupleNames } from "@/features/weddings/types"
import { mediaUrl } from "@/lib/media"

/**
 * Public wedding page (guests, no account). Phase 3 renders the published page with sharing; Phase 4
 * adds tag-revalidated caching, dream detail pages, contribution and reservation actions and OG images.
 * Drafts, private and suspended pages are indistinguishable from pages that don't exist.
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
  const cover = mediaUrl(wedding.coverImage)

  return {
    title,
    description,
    // Pages are kept out of search engines unless the couple opts in (brief §25).
    robots: wedding.allowSearchIndexing
      ? { index: true, follow: true }
      : { index: false, follow: false },
    alternates: { canonical: `/w/${wedding.slug}` },
    openGraph: {
      title,
      description,
      type: "website",
      ...(cover ? { images: [{ url: cover }] } : {}),
    },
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

  return (
    <WeddingPageView
      view={view}
      closing={
        <div className="w-full max-w-md">
          <SharePanel
            url={publicWeddingUrl(view.wedding.slug)}
            coupleNames={coupleNames(view.wedding)}
            from="guest"
          />
        </div>
      }
    />
  )
}

function WeddingPageSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading the wedding page…</span>
      <div className="h-[28rem] animate-pulse bg-espresso/80 sm:h-[34rem]" aria-hidden="true" />
      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-16 md:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-96 animate-pulse rounded-2xl bg-champagne-soft" />
        ))}
      </div>
    </div>
  )
}
