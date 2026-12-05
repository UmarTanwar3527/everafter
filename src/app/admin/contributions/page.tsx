import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { z } from "zod"

import { Pagination } from "@/components/admin/pagination"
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
import { CONTRIBUTION_FILTERS, listContributions } from "@/features/admin/queries"
import { formatDateTime } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { flagParam, oneOf, pageParam, textParam, type SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Contributions" }

const FILTERS = [...CONTRIBUTION_FILTERS, "flagged"] as const

export default function AdminContributionsPage({
  searchParams,
}: PageProps<"/admin/contributions">) {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Contributions"
        description="Every contribution across the platform. Pending, failed and expired rows never count towards funding."
      />
      <Suspense fallback={<DashboardSkeleton rows={6} />}>
        <Contributions searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Contributions({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminSession("/admin/contributions")
  const params = await searchParams
  const email = textParam(params, "q")
  const wedding = textParam(params, "wedding", 36)
  const weddingId = z.uuid().safeParse(wedding).success ? wedding : null
  const status = oneOf(params, "status", FILTERS)
  const includeTest = flagParam(params, "test") || Boolean(weddingId)
  const page = pageParam(params)
  const result = await listContributions({ email, weddingId, status, includeTest, page })

  return (
    <div className="grid gap-6">
      <SearchForm
        action="/admin/contributions"
        query={email}
        queryLabel="Guest email"
        placeholder="Full or partial email, e.g. ananya@"
        filters={[
          {
            name: "status",
            label: "Status",
            value: status,
            options: FILTERS.map((value) => ({ value, label: value.replaceAll("_", " ") })),
          },
        ]}
        checkbox={{ name: "test", label: "Include test data", checked: includeTest }}
      />
      {weddingId ? (
        <p className="text-sm text-muted-foreground">
          Showing one wedding.{" "}
          <Link href="/admin/contributions" className="text-primary underline">
            Show all
          </Link>
        </p>
      ) : null}
      <Table>
        <TableCaption>Newest first.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Guest</TableHead>
            <TableHead>For</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Message</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                No contributions found.
              </TableCell>
            </TableRow>
          ) : (
            result.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link
                    href={`/admin/payments?q=${row.id}&test=1`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {row.guest_name}
                  </Link>
                  {row.is_anonymous ? (
                    <Badge variant="outline" className="ml-2">
                      anonymous
                    </Badge>
                  ) : null}
                  <span className="block text-xs break-all text-muted-foreground">
                    {row.guest_email}
                  </span>
                </TableCell>
                <TableCell>
                  {row.wishlist_items?.title}
                  <span className="block text-xs text-muted-foreground">
                    /w/{row.weddings?.slug}
                  </span>
                </TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">
                  {formatINR(Number(row.amount))}
                  {Number(row.refunded_amount) > 0 ? (
                    <span className="block text-xs text-muted-foreground">
                      −{formatINR(Number(row.refunded_amount))}
                    </span>
                  ) : null}
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    <StatusBadge status={row.status} />
                    {row.is_test ? <Badge variant="test">test</Badge> : null}
                    {row.flagged_reason ? (
                      <Badge variant="destructive">{row.flagged_reason}</Badge>
                    ) : null}
                  </span>
                </TableCell>
                <TableCell className="max-w-xs text-sm break-words italic">
                  {row.message ? `“${row.message}”` : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(row.created_at)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <Pagination
        basePath="/admin/contributions"
        page={result.page}
        pageCount={result.pageCount}
        total={result.total}
        params={{ q: email, status, test: includeTest, wedding: weddingId }}
      />
    </div>
  )
}
