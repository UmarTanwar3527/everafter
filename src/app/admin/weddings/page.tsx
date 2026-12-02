import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { Pagination } from "@/components/admin/pagination"
import { SearchForm } from "@/components/admin/search-form"
import { StatusBadge } from "@/components/admin/status-badge"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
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
import { searchWeddings } from "@/features/admin/queries"
import { formatShortDate, formatWeddingDate } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { oneOf, pageParam, textParam, type SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Weddings" }

export default function AdminWeddingsPage({ searchParams }: PageProps<"/admin/weddings">) {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Weddings"
        description="Search wedding pages by names, address, owner email or id."
      />
      <Suspense fallback={<DashboardSkeleton rows={6} />}>
        <Weddings searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Weddings({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminSession("/admin/weddings")
  const params = await searchParams
  const q = textParam(params, "q")
  const filter = oneOf(params, "filter", ["published", "draft", "suspended"] as const)
  const page = pageParam(params)
  const result = await searchWeddings({ q, filter, page })

  return (
    <div className="grid gap-6">
      <SearchForm
        action="/admin/weddings"
        query={q}
        placeholder="Names, address (slug), owner email or id"
        filters={[
          {
            name: "filter",
            label: "State",
            value: filter,
            options: [
              { value: "published", label: "Live" },
              { value: "draft", label: "Draft" },
              { value: "suspended", label: "Suspended" },
            ],
          },
        ]}
      />
      <Table>
        <TableCaption>
          Wedding pages matching your search, newest first. Volume excludes test payments.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Couple</TableHead>
            <TableHead>Owner</TableHead>
            <TableHead>State</TableHead>
            <TableHead>Wedding date</TableHead>
            <TableHead>Items</TableHead>
            <TableHead>Verified volume</TableHead>
            <TableHead>Reports</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                No weddings found.
              </TableCell>
            </TableRow>
          ) : (
            result.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link
                    href={`/admin/weddings/${row.id}`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {row.names}
                  </Link>
                  <span className="block text-xs text-muted-foreground">/w/{row.slug}</span>
                </TableCell>
                <TableCell className="break-all">{row.ownerEmail}</TableCell>
                <TableCell>
                  <StatusBadge
                    status={
                      row.suspendedAt
                        ? "suspended"
                        : row.status === "published" && row.isPublic
                          ? "published"
                          : row.status
                    }
                  />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatWeddingDate(row.weddingDate) ?? "—"}
                </TableCell>
                <TableCell className="tabular-nums">{row.itemCount}</TableCell>
                <TableCell className="tabular-nums">{formatINR(row.verifiedVolume)}</TableCell>
                <TableCell
                  className={row.openReports > 0 ? "font-semibold text-destructive" : undefined}
                >
                  {row.openReports}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatShortDate(row.createdAt)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <Pagination
        basePath="/admin/weddings"
        page={result.page}
        pageCount={result.pageCount}
        total={result.total}
        params={{ q, filter }}
      />
    </div>
  )
}
