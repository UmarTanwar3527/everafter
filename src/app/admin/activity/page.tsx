import type { Metadata } from "next"
import { Suspense } from "react"

import { Pagination } from "@/components/admin/pagination"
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
import { listAdminActions } from "@/features/admin/queries"
import { formatDateTime } from "@/lib/dates"
import { pageParam, type SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Audit log" }

export default function AdminActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Audit log"
        description="Every administrator decision, recorded in the same transaction as the change. Entries can't be edited or deleted."
      />
      <Suspense fallback={<DashboardSkeleton rows={8} />}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Activity({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminSession("/admin/activity")
  const page = pageParam(await searchParams)
  const result = await listAdminActions(page)
  return (
    <div className="grid gap-6">
      <Table>
        <TableCaption>Newest first.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>When</TableHead>
            <TableHead>Administrator</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Target</TableHead>
            <TableHead>Reason</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                Nothing recorded yet.
              </TableCell>
            </TableRow>
          ) : (
            result.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-nowrap">
                  {formatDateTime(row.created_at)}
                </TableCell>
                <TableCell className="break-all">
                  {row.profiles?.full_name ?? row.profiles?.email ?? "—"}
                </TableCell>
                <TableCell className="font-medium">{row.action}</TableCell>
                <TableCell className="text-xs">
                  {row.target_type}
                  <span className="block font-mono break-all text-muted-foreground">
                    {row.target_id}
                  </span>
                </TableCell>
                <TableCell className="max-w-sm break-words">{row.reason ?? "—"}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <Pagination
        basePath="/admin/activity"
        page={result.page}
        pageCount={result.pageCount}
        total={result.total}
        params={{}}
      />
    </div>
  )
}
