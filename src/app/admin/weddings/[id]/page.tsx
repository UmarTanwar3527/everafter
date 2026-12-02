import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react"

import { StatusBadge } from "@/components/admin/status-badge"
import { SuspensionForm } from "@/components/admin/suspension-form"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { requireAdminSession } from "@/features/admin/access"
import { getWeddingDetail } from "@/features/admin/queries"
import { publicWeddingPath } from "@/features/weddings/types"
import { formatDateTime, formatWeddingDate } from "@/lib/dates"
import { formatINR } from "@/lib/money"

export const metadata: Metadata = { title: "Wedding" }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export default function AdminWeddingPage({ params }: PageProps<"/admin/weddings/[id]">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Wedding params={params} />
    </Suspense>
  )
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words whitespace-pre-line">{value || "—"}</dd>
    </div>
  )
}

async function Wedding({ params }: { params: PageProps<"/admin/weddings/[id]">["params"] }) {
  const { id } = await params
  const { role } = await requireAdminSession(`/admin/weddings/${id}`)
  if (!UUID.test(id)) notFound()
  const detail = await getWeddingDetail(id)
  if (!detail) notFound()
  const { wedding } = detail
  const live = wedding.status === "published" && wedding.is_public && !wedding.suspended_at

  return (
    <>
      <Link
        href="/admin/weddings"
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        All weddings
      </Link>
      <PageHeader
        eyebrow="Wedding"
        title={`${wedding.partner_one_name} & ${wedding.partner_two_name}`}
        description={`/w/${wedding.slug}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={wedding.suspended_at ? "suspended" : live ? "published" : wedding.status}
            />
            {live ? (
              <Button asChild variant="outline" size="sm">
                <a href={publicWeddingPath(wedding.slug)} target="_blank" rel="noopener noreferrer">
                  Open page
                  <ExternalLinkIcon aria-hidden="true" />
                </a>
              </Button>
            ) : null}
          </div>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Public content (review)</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm">
              <Field label="Title" value={wedding.title} />
              <Field label="Welcome message" value={wedding.welcome_message} />
              <Field label="Story" value={wedding.story} />
              <Field label="Date" value={formatWeddingDate(wedding.wedding_date)} />
              <Field
                label="Venue / city"
                value={[wedding.venue, wedding.city].filter(Boolean).join(", ")}
              />
              <Field
                label="Photos"
                value={[
                  wedding.cover_image ? "cover" : null,
                  wedding.profile_image ? "couple photo" : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              />
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Owner, members and money</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm">
            <ul className="grid gap-2">
              {detail.members.map((member) => (
                <li
                  key={member.user_id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <Link
                    href={`/admin/users/${member.user_id}`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {member.profiles?.full_name ?? member.profiles?.email ?? member.user_id}
                  </Link>
                  <span className="flex items-center gap-2 text-muted-foreground">
                    {member.role}
                    {member.profiles?.status === "suspended" ? (
                      <StatusBadge status="suspended" />
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
            <p>
              <span className="font-semibold">{formatINR(detail.totals.verifiedVolume)}</span>{" "}
              verified from {detail.totals.verifiedCount} contributions
              {detail.totals.includesTest ? " (includes test data)" : ""}.{" "}
              <Link
                href={`/admin/contributions?q=&wedding=${wedding.id}`}
                className="text-primary underline-offset-4 hover:underline"
              >
                See payments
              </Link>
            </p>
            <p className="text-muted-foreground">
              Created {formatDateTime(wedding.created_at)}
              {wedding.published_at
                ? ` · first published ${formatDateTime(wedding.published_at)}`
                : ""}
            </p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Wishlist ({detail.items.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 text-sm">
              {detail.items.map((item) => (
                <li key={item.id} className="grid gap-1 rounded-xl border border-border p-3">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {item.title}
                    <StatusBadge status={item.status} />
                    {!item.is_public ? <StatusBadge status="hidden" /> : null}
                  </p>
                  <p className="text-muted-foreground">
                    {item.item_type === "cash"
                      ? `Dream · target ${formatINR(Number(item.target_amount ?? 0))}`
                      : `Gift · ${formatINR(Number(item.product_price ?? 0))}`}
                    {item.external_url ? (
                      <>
                        {" "}
                        · <span className="break-all">{item.external_url}</span>
                      </>
                    ) : null}
                  </p>
                  {item.description ? (
                    <p className="whitespace-pre-line">{item.description}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Reports</CardTitle>
          </CardHeader>
          <CardContent>
            {detail.reports.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reports.</p>
            ) : (
              <ul className="grid gap-3 text-sm">
                {detail.reports.map((report) => (
                  <li key={report.id}>
                    <p className="flex items-center gap-2 font-medium">
                      {report.reason} <StatusBadge status={report.status} />
                    </p>
                    {report.description ? (
                      <p className="text-muted-foreground">{report.description}</p>
                    ) : null}
                    {report.resolution_notes ? <p>Decision: {report.resolution_notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/admin/reports"
              className="mt-3 inline-block text-sm text-primary underline-offset-4 hover:underline"
            >
              Review reports
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{wedding.suspended_at ? "Suspended" : "Suspend this page"}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 text-sm">
            {wedding.suspended_at ? (
              <p>
                Since {formatDateTime(wedding.suspended_at)}: {wedding.suspension_reason}
              </p>
            ) : null}
            {detail.actions.length > 0 ? (
              <ul className="grid gap-1 text-muted-foreground">
                {detail.actions.map((action) => (
                  <li key={action.id}>
                    {action.action}
                    {action.reason ? ` — ${action.reason}` : ""} ·{" "}
                    {formatDateTime(action.created_at)}
                  </li>
                ))}
              </ul>
            ) : null}
            {role === "admin" ? (
              <SuspensionForm
                target="wedding"
                id={wedding.id}
                suspended={Boolean(wedding.suspended_at)}
                label="page"
              />
            ) : (
              <p className="text-muted-foreground">Only administrators can suspend pages.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
