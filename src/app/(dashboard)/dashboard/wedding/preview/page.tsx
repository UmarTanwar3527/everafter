import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowLeftIcon, EyeIcon } from "lucide-react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { WeddingPageView } from "@/components/wedding/wedding-page-view"
import { requireWedding } from "@/features/weddings/access"
import { getBlessingsPreview, getWeddingPreview } from "@/features/weddings/queries"
import { isWeddingLive } from "@/features/weddings/types"

export const metadata: Metadata = { title: "Preview" }

export default function PreviewPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Preview />
    </Suspense>
  )
}

async function Preview() {
  const { wedding } = await requireWedding("/dashboard/wedding/preview")
  const [view, blessings] = await Promise.all([
    getWeddingPreview(wedding.id),
    getBlessingsPreview(wedding.id),
  ])
  const live = isWeddingLive(wedding)

  return (
    <div className="grid gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid gap-1">
          <p className="inline-flex items-center gap-2 eyebrow text-primary">
            <EyeIcon className="size-4" aria-hidden="true" />
            Preview
          </p>
          {/* The wedding title inside the preview is the page's h1, exactly as guests see it. */}
          <p className="font-heading text-3xl">This is exactly what guests see</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard/wedding">
            <ArrowLeftIcon aria-hidden="true" />
            Back to editing
          </Link>
        </Button>
      </div>

      {live ? null : (
        <Alert variant="warning" title="Not published yet">
          Guests can&rsquo;t open your page until you publish it. Guests also see
          &ldquo;Contribute&rdquo; and &ldquo;Reserve&rdquo; buttons on each item.
        </Alert>
      )}

      <div className="overflow-hidden rounded-3xl border border-border shadow-lift">
        {view ? (
          <WeddingPageView view={view} blessings={blessings} />
        ) : (
          <p className="p-10 text-center text-muted-foreground">
            We couldn&rsquo;t load your preview. Please refresh the page.
          </p>
        )}
      </div>
    </div>
  )
}
