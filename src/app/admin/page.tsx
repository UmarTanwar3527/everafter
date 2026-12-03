import type { Metadata } from "next"
import type { Route } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowRightIcon } from "lucide-react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { StatCard } from "@/components/dashboard/stat-card"
import { Alert } from "@/components/ui/alert"
import { requireAdminSession } from "@/features/admin/access"
import { getAdminOverview, recentAdminActions } from "@/features/admin/queries"
import { getIntegrationStatus } from "@/config/env"
import { formatDateTime } from "@/lib/dates"
import { formatINR } from "@/lib/money"

export const metadata: Metadata = { title: "Overview" }

export default function AdminOverviewPage() {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Platform overview"
        description="Live figures from the database. Money excludes simulated and test transactions."
      />
      <Suspense fallback={<DashboardSkeleton />}>
        <Overview />
      </Suspense>
    </>
  )
}

function AttentionLink({ href, count, label }: { href: Route; count: number; label: string }) {
  if (count === 0) return null
  return (
    <li>
      <Link
        href={href}
        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium hover:border-espresso/30"
      >
        <span>
          <span className="font-semibold text-destructive tabular-nums">{count}</span> {label}
        </span>
        <ArrowRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
      </Link>
    </li>
  )
}

async function Overview() {
  await requireAdminSession()
  const [overview, actions] = await Promise.all([getAdminOverview(), recentAdminActions(12)])
  const integrations = getIntegrationStatus()
  const attention =
    overview.openReports +
    overview.failedWebhooks +
    overview.flaggedContributions +
    overview.failedEmails

  return (
    <div className="grid gap-10">
      {integrations.payments === "disabled" || !integrations.email ? (
        <Alert variant="warning" title="Some integrations are off">
          {integrations.payments === "disabled" ? "Online payments are disabled. " : null}
          {!integrations.email ? "Email delivery is not configured. " : null}
          See the launch checklist in MANUAL_SETUP.md.
        </Alert>
      ) : null}

      <section aria-labelledby="money-heading" className="grid gap-4">
        <h2 id="money-heading" className="font-heading text-2xl">
          Money and activity
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            emphasis
            label="Verified contribution volume"
            value={formatINR(overview.verifiedVolume)}
            detail={`${overview.verifiedContributions} contributions · ${formatINR(overview.refundedVolume)} refunded`}
          />
          <StatCard
            label="Guest fees collected"
            value={formatINR(overview.feesCollected)}
            detail="Convenience fees on verified contributions, before Razorpay's charges"
          />
          <StatCard
            label="Pending payments"
            value={overview.pendingPayments}
            detail="Created or authorised, not yet captured"
          />
          <StatCard label="Failed payments" value={overview.failedPayments} />
          <StatCard
            label="Active gift reservations"
            value={overview.activeReservations}
            detail="Reserved or purchased"
          />
        </dl>
      </section>

      <section aria-labelledby="platform-heading" className="grid gap-4">
        <h2 id="platform-heading" className="font-heading text-2xl">
          People and pages
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Users"
            value={overview.totalUsers}
            detail={`${overview.suspendedUsers} suspended`}
          />
          <StatCard label="Weddings" value={overview.totalWeddings} />
          <StatCard
            label="Published weddings"
            value={overview.publishedWeddings}
            detail={`${overview.suspendedWeddings} suspended`}
          />
          <StatCard label="Open reports" value={overview.openReports} />
        </dl>
      </section>

      <section aria-labelledby="attention-heading" className="grid gap-4">
        <h2 id="attention-heading" className="font-heading text-2xl">
          Needs attention
        </h2>
        {attention === 0 ? (
          <p className="text-muted-foreground">Nothing needs attention right now.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            <AttentionLink
              href="/admin/reports?status=open"
              count={overview.openReports}
              label="open reports"
            />
            <AttentionLink
              href="/admin/payments#webhooks"
              count={overview.failedWebhooks}
              label="webhook events to reprocess"
            />
            <AttentionLink
              href={"/admin/payments?status=flagged" as Route}
              count={overview.flaggedContributions}
              label="contributions flagged for review"
            />
            <AttentionLink
              href="/admin/payments#emails"
              count={overview.failedEmails}
              label="failed emails"
            />
          </ul>
        )}
      </section>

      <section aria-labelledby="activity-heading" className="grid gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="activity-heading" className="font-heading text-2xl">
            Recent admin decisions
          </h2>
          <Link
            href="/admin/activity"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Full audit log
          </Link>
        </div>
        {actions.length === 0 ? (
          <p className="text-muted-foreground">No admin decisions recorded yet.</p>
        ) : (
          <ul className="grid gap-2">
            {actions.map((action) => (
              <li
                key={action.id}
                className="rounded-xl border border-border bg-card px-4 py-3 text-sm"
              >
                <span className="font-medium">{action.action}</span> by{" "}
                {action.profiles?.full_name ?? action.profiles?.email ?? "an administrator"}
                {action.reason ? <> — {action.reason}</> : null}
                <span className="block text-xs text-muted-foreground">
                  {formatDateTime(action.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
