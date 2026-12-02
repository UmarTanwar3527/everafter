import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"

import { Container } from "@/components/layout/container"
import { ReportForm } from "@/components/reports/report-form"
import { getPublicWeddingView } from "@/features/weddings/public-queries"
import { isValidSlug } from "@/features/weddings/slug"
import { coupleNames, publicWeddingPath } from "@/features/weddings/types"

export const metadata: Metadata = {
  title: "Report this page",
  robots: { index: false, follow: false },
}

export default function ReportPage({ params }: PageProps<"/w/[slug]/report">) {
  return (
    <>
      {/* The wedding layout's header is light-on-dark. */}
      <div aria-hidden="true" className="h-16 bg-espresso" />
      <Container size="narrow" className="pt-12 pb-20">
        <Suspense fallback={<p role="status">Loading…</p>}>
          <Report params={params} />
        </Suspense>
      </Container>
    </>
  )
}

async function Report({ params }: { params: PageProps<"/w/[slug]/report">["params"] }) {
  const { slug } = await params
  const normalised = slug.trim().toLowerCase()
  const view = isValidSlug(normalised) ? await getPublicWeddingView(normalised) : null
  if (!view) notFound()

  return (
    <div className="grid gap-8">
      <Link
        href={publicWeddingPath(view.wedding.slug)}
        className="inline-flex w-fit items-center gap-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to {coupleNames(view.wedding)}&rsquo;s page
      </Link>
      <div className="grid gap-3">
        <h1 className="text-4xl">Report this page</h1>
        <p className="text-muted-foreground">
          If something on this wedding page looks fraudulent, offensive or misleading, let us know.
          Reports are confidential: the couple isn&rsquo;t told who sent them.
        </p>
      </div>
      <div className="rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
        <ReportForm slug={view.wedding.slug} />
      </div>
    </div>
  )
}
