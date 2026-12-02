import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { ReportReviewForm } from "@/components/admin/report-review-form"
import { StatusBadge } from "@/components/admin/status-badge"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { requireAdminSession } from "@/features/admin/access"
import { listReports, REPORT_FILTERS } from "@/features/admin/queries"
import { REPORT_REASONS } from "@/features/reports/schemas"
import { formatDateTime } from "@/lib/dates"
import { oneOf, type SearchParams } from "@/lib/search-params"
import { FlagIcon } from "lucide-react"

export const metadata: Metadata = { title: "Reports" }

const REASON_LABELS = Object.fromEntries(
  REPORT_REASONS.map((reason) => [reason.value, reason.label])
)

export default function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Reported content"
        description="Reports from guests about wedding pages. Record a decision for every report; suspend the page from the wedding's admin page if needed."
      />
      <Suspense fallback={<DashboardSkeleton rows={4} />}>
        <Reports searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Reports({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminSession("/admin/reports")
  const status = oneOf(await searchParams, "status", REPORT_FILTERS)
  const reports = await listReports(status)

  return (
    <div className="grid gap-6">
      <nav aria-label="Filter reports" className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant={status === null ? "default" : "outline"}>
          <Link href="/admin/reports">All</Link>
        </Button>
        {REPORT_FILTERS.map((value) => (
          <Button key={value} asChild size="sm" variant={status === value ? "default" : "outline"}>
            <Link href={`/admin/reports?status=${value}`}>{value}</Link>
          </Button>
        ))}
      </nav>
      {reports.length === 0 ? (
        <EmptyState
          icon={FlagIcon}
          title="No reports"
          description="Nothing has been reported with this status."
        />
      ) : (
        <ul className="grid gap-4">
          {reports.map((report) => (
            <li
              key={report.id}
              className="grid gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
            >
              <div className="grid content-start gap-2 text-sm">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-heading text-lg">
                    {REASON_LABELS[report.reason] ?? report.reason}
                  </span>
                  <StatusBadge status={report.status} />
                  {report.weddings?.suspended_at ? <StatusBadge status="suspended" /> : null}
                </p>
                {report.weddings && report.wedding_id ? (
                  <p>
                    About{" "}
                    <Link
                      href={`/admin/weddings/${report.wedding_id}`}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {report.weddings.partner_one_name} &amp; {report.weddings.partner_two_name}
                    </Link>{" "}
                    <span className="text-muted-foreground">(/w/{report.weddings.slug})</span>
                  </p>
                ) : (
                  <p className="text-muted-foreground">The wedding no longer exists.</p>
                )}
                {report.description ? (
                  <p className="whitespace-pre-line">{report.description}</p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(report.created_at)}
                  {report.reporter_email ? ` · from ${report.reporter_email}` : " · anonymous"}
                </p>
                {report.resolution_notes ? (
                  <p className="rounded-xl bg-champagne-soft px-3 py-2">
                    Decision: {report.resolution_notes}
                    {report.reviewed_at ? (
                      <span className="block text-xs text-muted-foreground">
                        {formatDateTime(report.reviewed_at)}
                      </span>
                    ) : null}
                  </p>
                ) : null}
              </div>
              <ReportReviewForm reportId={report.id} status={report.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
