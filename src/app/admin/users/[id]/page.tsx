import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeftIcon } from "lucide-react"

import { StatusBadge } from "@/components/admin/status-badge"
import { SuspensionForm } from "@/components/admin/suspension-form"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { requireAdminSession } from "@/features/admin/access"
import { getUserDetail } from "@/features/admin/queries"
import { formatDateTime } from "@/lib/dates"

export const metadata: Metadata = { title: "User" }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export default function AdminUserPage({ params }: PageProps<"/admin/users/[id]">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <User params={params} />
    </Suspense>
  )
}

async function User({ params }: { params: PageProps<"/admin/users/[id]">["params"] }) {
  const { id } = await params
  const { user: admin, role } = await requireAdminSession(`/admin/users/${id}`)
  if (!UUID.test(id)) notFound()
  const detail = await getUserDetail(id)
  if (!detail) notFound()
  const { profile } = detail

  return (
    <>
      <Link
        href="/admin/users"
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        All users
      </Link>
      <PageHeader
        eyebrow={detail.adminRole ? `User · ${detail.adminRole}` : "User"}
        title={profile.full_name ?? profile.email ?? "Unnamed user"}
        description={<span className="break-all">{profile.email}</span>}
        actions={<StatusBadge status={profile.status} />}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Joined</dt>
                <dd>{formatDateTime(profile.created_at)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd>{profile.phone ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">User id</dt>
                <dd className="font-mono text-xs break-all">{profile.id}</dd>
              </div>
              {profile.suspended_at ? (
                <div>
                  <dt className="text-muted-foreground">Suspended</dt>
                  <dd>
                    {formatDateTime(profile.suspended_at)} — {profile.suspension_reason}
                  </dd>
                </div>
              ) : null}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Weddings</CardTitle>
          </CardHeader>
          <CardContent>
            {detail.memberships.length === 0 ? (
              <p className="text-sm text-muted-foreground">Not a member of any wedding yet.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {detail.memberships.map((membership) =>
                  membership.weddings ? (
                    <li
                      key={membership.weddings.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <Link
                        href={`/admin/weddings/${membership.weddings.id}`}
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        {membership.weddings.partner_one_name} &amp;{" "}
                        {membership.weddings.partner_two_name}
                      </Link>
                      <span className="flex items-center gap-2 text-muted-foreground">
                        {membership.role}
                        <StatusBadge
                          status={
                            membership.weddings.suspended_at
                              ? "suspended"
                              : membership.weddings.status
                          }
                        />
                      </span>
                    </li>
                  ) : null
                )}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Admin decisions about this account</CardTitle>
          </CardHeader>
          <CardContent>
            {detail.actions.length === 0 ? (
              <p className="text-sm text-muted-foreground">None recorded.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {detail.actions.map((action) => (
                  <li key={action.id}>
                    <span className="font-medium">{action.action}</span>
                    {action.reason ? ` — ${action.reason}` : ""}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(action.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        {role === "admin" && admin.id !== profile.id ? (
          <Card>
            <CardHeader>
              <CardTitle>
                {profile.status === "suspended" ? "Restore account" : "Suspend account"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <SuspensionForm
                target="user"
                id={profile.id}
                suspended={profile.status === "suspended"}
                label="account"
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    </>
  )
}
