import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { Pagination } from "@/components/admin/pagination"
import { ReprocessButton } from "@/components/admin/payment-actions"
import { SearchForm } from "@/components/admin/search-form"
import { StatusBadge } from "@/components/admin/status-badge"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { requireAdminSession } from "@/features/admin/access"
import { listFailedEmails, listFailedEvents, searchPayments } from "@/features/admin/queries"
import { formatDateTime } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { flagParam, oneOf, pageParam, textParam, type SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Payments" }

const STATUSES = [
  "created",
  "authorized",
  "captured",
  "failed",
  "partially_refunded",
  "refunded",
  "flagged",
] as const

export default function AdminPaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Payments"
        description="Search by Razorpay order, payment or refund id, contribution id or the guest's exact email."
      />
      <Suspense fallback={<DashboardSkeleton rows={6} />}>
        <Payments searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Payments({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { role } = await requireAdminSession("/admin/payments")
  const params = await searchParams
  const q = textParam(params, "q")
  const status = oneOf(params, "status", STATUSES)
  const includeTest = flagParam(params, "test")
  const page = pageParam(params)
  const [result, events, emails] = await Promise.all([
    searchPayments({ q, status, includeTest, page }),
    listFailedEvents(),
    listFailedEmails(),
  ])

  return (
    <div className="grid gap-10">
      <div className="grid gap-6">
        <SearchForm
          action="/admin/payments"
          query={q}
          placeholder="order_…, pay_…, rfnd_…, contribution id or guest email"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: STATUSES.map((value) => ({ value, label: value.replaceAll("_", " ") })),
            },
          ]}
          checkbox={{ name: "test", label: "Include test payments", checked: includeTest }}
        />
        <Table>
          <TableCaption>Transactions, newest first.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Guest</TableHead>
              <TableHead>For</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Contribution</TableHead>
              <TableHead>Provider reference</TableHead>
              <TableHead>Created</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No payments found{includeTest ? "" : " (test payments are hidden)"}.
                </TableCell>
              </TableRow>
            ) : (
              result.rows.map((row) => (
                <TableRow key={row.paymentId}>
                  <TableCell>
                    <Link
                      href={`/admin/payments/${row.paymentId}`}
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      {row.guestName}
                    </Link>
                    <span className="block text-xs break-all text-muted-foreground">
                      {row.guestEmail}
                    </span>
                  </TableCell>
                  <TableCell>
                    {row.itemTitle}
                    <span className="block text-xs text-muted-foreground">
                      /w/{row.weddingSlug}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {formatINR(row.amount)}
                    {row.refundedAmount > 0 ? (
                      <span className="block text-xs text-muted-foreground">
                        −{formatINR(row.refundedAmount)}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      <StatusBadge status={row.paymentStatus} />
                      {row.isTest ? <Badge variant="test">test</Badge> : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="flex flex-wrap gap-1">
                      <StatusBadge status={row.contributionStatus} />
                      {row.flaggedReason ? (
                        <Badge variant="destructive">{row.flaggedReason}</Badge>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-xs break-all">
                    {row.providerOrderId}
                    {row.providerPaymentId ? (
                      <span className="block">{row.providerPaymentId}</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDateTime(row.createdAt)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <Pagination
          basePath="/admin/payments"
          page={result.page}
          pageCount={result.pageCount}
          total={result.total}
          params={{ q, status, test: includeTest }}
        />
      </div>

      <section id="webhooks" aria-labelledby="webhooks-heading" className="grid scroll-mt-24 gap-4">
        <h2 id="webhooks-heading" className="font-heading text-2xl">
          Webhook events to reconcile
        </h2>
        <p className="text-sm text-muted-foreground">
          Events that failed to apply (or never finished). Reprocessing is safe: every update is
          idempotent.
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Error</TableHead>
              <TableHead>Received</TableHead>
              <TableHead>
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  All webhook events were processed.
                </TableCell>
              </TableRow>
            ) : (
              events.map((event) => (
                <TableRow key={event.id}>
                  <TableCell>
                    {event.event_type}
                    <span className="block font-mono text-xs break-all text-muted-foreground">
                      {event.provider} · {event.provider_event_id}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={event.status} />
                  </TableCell>
                  <TableCell className="max-w-xs text-xs break-words">
                    {event.error ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDateTime(event.created_at)}
                  </TableCell>
                  <TableCell>
                    {role === "admin" ? <ReprocessButton eventId={event.id} /> : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>

      <section id="emails" aria-labelledby="emails-heading" className="grid scroll-mt-24 gap-4">
        <h2 id="emails-heading" className="font-heading text-2xl">
          Failed emails
        </h2>
        <p className="text-sm text-muted-foreground">
          Email problems never affect payments. Failed emails are retried automatically by the
          scheduled job (up to five attempts).
        </p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Template</TableHead>
              <TableHead>Recipient</TableHead>
              <TableHead>Attempts</TableHead>
              <TableHead>Error</TableHead>
              <TableHead>First tried</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {emails.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                  No failed emails.
                </TableCell>
              </TableRow>
            ) : (
              emails.map((email) => (
                <TableRow key={email.id}>
                  <TableCell>{email.template}</TableCell>
                  <TableCell className="break-all">{email.recipient_email}</TableCell>
                  <TableCell className="tabular-nums">{email.attempts}</TableCell>
                  <TableCell className="max-w-xs text-xs break-words">
                    {email.error ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDateTime(email.created_at)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </section>
    </div>
  )
}
