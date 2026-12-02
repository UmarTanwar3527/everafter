import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { DreamDetail } from "@/components/wedding/dream-detail"
import { WeddingPageSkeleton } from "@/components/wedding/wedding-page-skeleton"
import { getPublicBlessings, getPublicWeddingView } from "@/features/weddings/public-queries"
import { isValidSlug } from "@/features/weddings/slug"
import { coupleNames, dreamPath } from "@/features/weddings/types"
import { paymentsOpen } from "@/lib/payments/config"

/** One dream or gift on its own page: the full story, progress, blessings and the guest's options. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

async function load(params: PageProps<"/w/[slug]/dream/[id]">["params"]) {
  const { slug, id } = await params
  const normalised = slug.trim().toLowerCase()
  if (!isValidSlug(normalised) || !UUID.test(id)) return null
  const view = await getPublicWeddingView(normalised)
  const item = view?.items.find((entry) => entry.id === id)
  return view && item ? { view, item } : null
}

export async function generateMetadata({
  params,
}: PageProps<"/w/[slug]/dream/[id]">): Promise<Metadata> {
  const found = await load(params)
  if (!found) return { title: "Not found", robots: { index: false, follow: false } }
  const { view, item } = found
  const names = coupleNames(view.wedding)
  const title = `${item.title} · ${names}`
  const description =
    item.description ?? `Help ${names} with ${item.title} — a wish from their wedding wishlist.`
  return {
    title: { absolute: `${title} · EverAfter` },
    description,
    robots: view.wedding.allowSearchIndexing
      ? { index: true, follow: true }
      : { index: false, follow: false },
    alternates: { canonical: dreamPath(view.wedding.slug, item.id) },
    openGraph: { title, description, type: "website" },
  }
}

export default function DreamPage({ params }: PageProps<"/w/[slug]/dream/[id]">) {
  return (
    <Suspense fallback={<WeddingPageSkeleton label="Loading…" />}>
      <Dream params={params} />
    </Suspense>
  )
}

async function Dream({ params }: { params: PageProps<"/w/[slug]/dream/[id]">["params"] }) {
  const found = await load(params)
  if (!found) notFound()
  const blessings = await getPublicBlessings(found.view.wedding.id, found.item.id)
  return (
    <DreamDetail
      view={found.view}
      item={found.item}
      blessings={blessings}
      paymentsOpen={paymentsOpen()}
    />
  )
}
