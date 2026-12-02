import type { Metadata } from "next"
import { Suspense } from "react"

import { Pagination } from "@/components/admin/pagination"
import { StatusBadge } from "@/components/admin/status-badge"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Button } from "@/components/ui/button"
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
import { listReservations, RESERVATION_FILTERS } from "@/features/admin/queries"
import { formatDateTime, formatShortDate, isPast } from "@/lib/dates"
import { formatINR } from "@/lib/money"
import { oneOf, pageParam, type SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Gift reservations" }

export default function AdminGiftsPage({ searchParams }: PageProps<"/admin/gifts">) {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Gift reservations"
        description="Reservations of physical gifts. Purchases are confirmed by guests and are not verified."
      />
      <Suspense fallback={<DashboardSkeleton rows={6} />}>
        <Gifts searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Gifts({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminSession("/admin/gifts")
  const params = await searchParams
  const status = oneOf(params, "status", RESERVATION_FILTERS)
  const page = pageParam(params)
  const result = await listReservations({ status, page })

  return (
    <div className="grid gap-6">
      <form
        method="get"
        action="/admin/gifts"
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft"
      >
        <div className="grid gap-1.5">
          <Label htmlFor="gift-status">Status</Label>
          <NativeSelect id="gift-status" name="status" defaultValue={status ?? ""}>
            <option value="">All</option>
            {RESERVATION_FILTERS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit">Filter</Button>
      </form>
      <Table>
        <TableCaption>
          Newest first. A “reserved” hold past its end date is treated as expired.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Gift</TableHead>
            <TableHead>Wedding</TableHead>
            <TableHead>Guest</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Hold ends</TableHead>
            <TableHead>Reserved</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                No reservations.
              </TableCell>
            </TableRow>
          ) : (
            result.rows.map((row) => {
              const lapsed = row.status === "reserved" && isPast(row.expires_at)
              return (
                <TableRow key={row.id}>
                  <TableCell>
                    {row.wishlist_items?.title}
                    {row.wishlist_items?.product_price ? (
                      <span className="block text-xs text-muted-foreground">
                        {formatINR(Number(row.wishlist_items.product_price))}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {row.weddings?.partner_one_name} &amp; {row.weddings?.partner_two_name}
                    <span className="block text-xs text-muted-foreground">
                      /w/{row.weddings?.slug}
                    </span>
                  </TableCell>
                  <TableCell>
                    {row.guest_name}
                    <span className="block text-xs break-all text-muted-foreground">
                      {row.guest_email}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={lapsed ? "expired" : row.status} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {row.status === "reserved"
                      ? formatShortDate(row.expires_at)
                      : row.purchased_at
                        ? `Bought ${formatShortDate(row.purchased_at)}`
                        : "—"}
                    {row.reminder_sent_at ? (
                      <span className="block text-xs text-muted-foreground">Reminder sent</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDateTime(row.created_at)}
                  </TableCell>
                </TableRow>
              )
            })
          )}
        </TableBody>
      </Table>
      <Pagination
        basePath="/admin/gifts"
        page={result.page}
        pageCount={result.pageCount}
        total={result.total}
        params={{ status }}
      />
    </div>
  )
}
