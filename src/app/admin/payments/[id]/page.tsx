import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"

import { ReconcileButton, RefundForm } from "@/components/admin/payment-actions"
import { StatusBadge } from "@/components/admin/status-badge"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { requireAdminSession } from "@/features/admin/access"
import { getPaymentDetail } from "@/features/admin/queries"
import { formatDateTime } from "@/lib/dates"
import { formatINR } from "@/lib/money"

export const metadata: Metadata = { title: "Payment" }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export default function AdminPaymentPage({ params }: PageProps<"/admin/payments/[id]">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Payment params={params} />
    </Suspense>
  )
}

async function Payment({ params }: { params: PageProps<"/admin/payments/[id]">["params"] }) {
  const { id } = await params
  const { role } = await requireAdminSession(`/admin/payments/${id}`)
  if (!UUID.test(id)) notFound()
  const detail = await getPaymentDetail(id)
  if (!detail) notFound()
  const { payment } = detail
  const contribution = payment.contributions
  const committedRefunds = detail.refunds
    .filter((refund) => refund.status !== "failed")
    .reduce((sum, refund) => sum + Number(refund.amount), 0)
  const refundable = Number(payment.amount) - committedRefunds
  const canRefund =
    role === "admin" &&
    (payment.status === "captured" || payment.status === "partially_refunded") &&
    refundable > 0

  return (
    <>
      <Link
        href="/admin/payments"
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        All payments
      </Link>
      <PageHeader
        eyebrow={`Payment · ${payment.provider}`}
        title={formatINR(Number(payment.amount))}
        description={
          <span className="font-mono text-xs break-all">{payment.provider_order_id}</span>
        }
        actions={
          <span className="flex flex-wrap gap-2">
            <StatusBadge status={payment.status} />
            {payment.is_test ? <Badge variant="test">test</Badge> : null}
          </span>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Contribution</CardTitle>
          </CardHeader>
          <CardContent>
            {contribution ? (
              <dl className="grid gap-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">Guest</dt>
                  <dd>
                    {contribution.guest_name}
                    {contribution.is_anonymous ? " (anonymous to other guests)" : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-all">{contribution.guest_email}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">For</dt>
                  <dd>
                    {contribution.wishlist_items?.title} · {contribution.weddings?.partner_one_name}{" "}
                    &amp; {contribution.weddings?.partner_two_name}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="flex flex-wrap gap-2">
                    <StatusBadge status={contribution.status} />
                    {contribution.flagged_reason ? (
                      <Badge variant="destructive">Flagged: {contribution.flagged_reason}</Badge>
                    ) : null}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Refunded</dt>
                  <dd>{formatINR(Number(contribution.refunded_amount))}</dd>
                </div>
                {contribution.message ? (
                  <div>
                    <dt className="text-muted-foreground">Message</dt>
                    <dd className="italic">“{contribution.message}”</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-muted-foreground">Provider payment id</dt>
                  <dd className="font-mono text-xs break-all">
                    {payment.provider_payment_id ?? "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Method</dt>
                  <dd>{payment.method ?? "—"}</dd>
                </div>
                {payment.failure_reason ? (
                  <div>
                    <dt className="text-muted-foreground">Failure</dt>
                    <dd>{payment.failure_reason}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-muted-foreground">Contribution id</dt>
                  <dd className="font-mono text-xs break-all">{contribution.id}</dd>
                </div>
              </dl>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">
            {role === "admin" && payment.provider === "razorpay" ? (
              <ReconcileButton paymentId={payment.id} />
            ) : null}
            {canRefund && contribution ? (
              <RefundForm contributionId={contribution.id} refundable={refundable} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {role !== "admin"
                  ? "Only administrators can refund."
                  : refundable <= 0
                    ? "Fully refunded."
                    : "Only captured payments can be refunded."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <section aria-labelledby="history-heading" className="mt-10 grid gap-4">
        <h2 id="history-heading" className="font-heading text-2xl">
          Status history
        </h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Provider event</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {detail.history.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(entry.created_at)}
                </TableCell>
                <TableCell>{entry.from_status ?? "—"}</TableCell>
                <TableCell>
                  <StatusBadge status={entry.to_status} />
                </TableCell>
                <TableCell>{entry.source}</TableCell>
                <TableCell className="font-mono text-xs break-all">
                  {entry.provider_event_id ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section aria-labelledby="refunds-heading" className="mt-10 grid gap-4">
        <h2 id="refunds-heading" className="font-heading text-2xl">
          Refunds
        </h2>
        {detail.refunds.length === 0 ? (
          <p className="text-muted-foreground">No refunds.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Provider refund id</TableHead>
                <TableHead>Requested</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {detail.refunds.map((refund) => (
                <TableRow key={refund.id}>
                  <TableCell className="tabular-nums">{formatINR(Number(refund.amount))}</TableCell>
                  <TableCell>
                    <StatusBadge status={refund.status} />
                  </TableCell>
                  <TableCell>{refund.reason ?? "—"}</TableCell>
                  <TableCell className="font-mono text-xs break-all">
                    {refund.provider_refund_id ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDateTime(refund.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </>
  )
}
