import type { Metadata } from "next"
import { Suspense } from "react"
import { HandCoinsIcon } from "lucide-react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Pagination } from "@/components/admin/pagination"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { getIntegrationStatus } from "@/config/env"
import { requireWedding } from "@/features/weddings/access"
import {
  CONTRIBUTION_PAGE_SIZE,
  getContributions,
  type ContributionRecord,
  type ContributionStatus,
} from "@/features/weddings/queries"
import { formatDateTime } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { pageParam } from "@/lib/search-params"

export const metadata: Metadata = { title: "Contributions" }

const statuses: Record<
  ContributionStatus,
  { label: string; variant: "success" | "outline" | "destructive" | "soft"; counts: boolean }
> = {
  paid: { label: "Received", variant: "success", counts: true },
  partially_refunded: { label: "Partly refunded", variant: "soft", counts: true },
  refunded: { label: "Refunded", variant: "outline", counts: false },
  pending: { label: "Awaiting payment", variant: "outline", counts: false },
  failed: { label: "Payment failed", variant: "destructive", counts: false },
  expired: { label: "Expired", variant: "outline", counts: false },
}

export default function ContributionsPage({ searchParams }: PageProps<"/dashboard/contributions">) {
  return (
    <>
      <PageHeader
        eyebrow="Contributions"
        title="Contributions"
        description="Every contribution to your dreams. Only verified payments count towards your totals — pending and failed payments never do."
      />
      <Suspense fallback={<DashboardSkeleton rows={5} />}>
        <Contributions searchParams={searchParams} />
      </Suspense>
    </>
  )
}

function ContributionRow({ contribution }: { contribution: ContributionRecord }) {
  const status = statuses[contribution.status]
  const net = contribution.amount - contribution.refundedAmount
  return (
    <li className="grid gap-3 rounded-2xl border border-border bg-card p-5 shadow-soft sm:grid-cols-[1fr_auto]">
      <div className="grid min-w-0 grid-cols-1 gap-1.5">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{contribution.guestName}</span>
          {contribution.isAnonymous ? (
            <Badge variant="outline">Anonymous to other guests</Badge>
          ) : null}
          {contribution.isTest ? <Badge variant="test">Test</Badge> : null}
        </p>
        <p className="truncate text-sm text-muted-foreground">
          {contribution.guestEmail} · towards {contribution.itemTitle}
        </p>
        {contribution.message ? (
          <p className="font-editorial text-lg leading-snug italic">
            &ldquo;{contribution.message}&rdquo;
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          <time dateTime={contribution.paidAt ?? contribution.createdAt}>
            {formatDateTime(contribution.paidAt ?? contribution.createdAt)}
          </time>
        </p>
      </div>
      <div className="flex items-start gap-3 sm:flex-col sm:items-end">
        <p
          className={
            status.counts
              ? "font-heading text-2xl tabular-nums"
              : "font-heading text-2xl text-muted-foreground tabular-nums"
          }
        >
          {formatINR(status.counts ? net : contribution.amount)}
        </p>
        <Badge variant={status.variant}>{status.label}</Badge>
        {contribution.refundedAmount > 0 ? (
          <p className="text-xs text-muted-foreground">
            {formatINR(contribution.refundedAmount)} refunded of {formatINR(contribution.amount)}
          </p>
        ) : null}
      </div>
    </li>
  )
}

async function Contributions({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard/contributions">["searchParams"]
}) {
  const { wedding } = await requireWedding("/dashboard/contributions")
  const page = pageParam(await searchParams)
  const { records: contributions, total } = await getContributions(wedding.id, page)
  const pageCount = Math.max(1, Math.ceil(total / CONTRIBUTION_PAGE_SIZE))
  const paymentsOff = getIntegrationStatus().payments === "disabled"

  return (
    <div className="grid gap-6">
      {paymentsOff ? (
        <Alert title="Online contributions aren't open yet">
          EverAfter is finishing its payment set-up, so guests can&rsquo;t contribute online yet.
          Your page and wishlist are ready for when they can.
        </Alert>
      ) : null}

      {total === 0 ? (
        <EmptyState
          icon={HandCoinsIcon}
          title="No contributions yet"
          description="When guests contribute to your dreams, you'll see who gave, how much and their messages here."
        />
      ) : (
        <>
          <ol className="grid grid-cols-1 gap-3">
            {contributions.map((contribution) => (
              <ContributionRow key={contribution.id} contribution={contribution} />
            ))}
          </ol>
          <Pagination
            basePath="/dashboard/contributions"
            page={page}
            pageCount={pageCount}
            total={total}
            params={{}}
          />
        </>
      )}
    </div>
  )
}
