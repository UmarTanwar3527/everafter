import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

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
import { searchUsers } from "@/features/admin/queries"
import { formatShortDate } from "@/lib/dates"
import { oneOf, pageParam, textParam, type SearchParams } from "@/lib/search-params"

export const metadata: Metadata = { title: "Users" }

export default function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Search accounts by email, name or id."
      />
      <Suspense fallback={<DashboardSkeleton rows={6} />}>
        <Users searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function Users({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireAdminSession("/admin/users")
  const params = await searchParams
  const q = textParam(params, "q")
  const status = oneOf(params, "status", ["active", "suspended"] as const)
  const page = pageParam(params)
  const result = await searchUsers({ q, status, page })

  return (
    <div className="grid gap-6">
      <SearchForm
        action="/admin/users"
        query={q}
        placeholder="Email, name or user id"
        filters={[
          {
            name: "status",
            label: "Status",
            value: status,
            options: [
              { value: "active", label: "Active" },
              { value: "suspended", label: "Suspended" },
            ],
          },
        ]}
      />
      <Table>
        <TableCaption>Users matching your search, newest first.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Weddings</TableHead>
            <TableHead>Joined</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                No users found.
              </TableCell>
            </TableRow>
          ) : (
            result.rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link
                    href={`/admin/users/${row.id}`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {row.fullName ?? "Unnamed"}
                  </Link>
                  {row.adminRole ? (
                    <Badge variant="outline" className="ml-2">
                      {row.adminRole}
                    </Badge>
                  ) : null}
                </TableCell>
                <TableCell className="break-all">{row.email}</TableCell>
                <TableCell>
                  <StatusBadge status={row.status} />
                </TableCell>
                <TableCell className="tabular-nums">{row.weddingCount}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {formatShortDate(row.createdAt)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
      <Pagination
        basePath="/admin/users"
        page={result.page}
        pageCount={result.pageCount}
        total={result.total}
        params={{ q, status }}
      />
    </div>
  )
}
