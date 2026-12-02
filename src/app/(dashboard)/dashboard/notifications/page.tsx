import type { Metadata } from "next"
import { Suspense } from "react"
import { BellIcon } from "lucide-react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { EmptyState } from "@/components/dashboard/empty-state"
import { MarkReadButton } from "@/components/dashboard/mark-read-button"
import { PageHeader } from "@/components/dashboard/page-header"
import { Badge } from "@/components/ui/badge"
import { requireWedding } from "@/features/weddings/access"
import { getNotifications } from "@/features/notifications/queries"
import { formatDateTime } from "@/lib/dates"

export const metadata: Metadata = { title: "Notifications" }

export default function NotificationsPage() {
  return (
    <Suspense fallback={<DashboardSkeleton rows={5} />}>
      <Notifications />
    </Suspense>
  )
}

async function Notifications() {
  await requireWedding("/dashboard/notifications")
  const notifications = await getNotifications(100)
  const unread = notifications.filter((notification) => !notification.isRead).length

  return (
    <>
      <PageHeader
        eyebrow="Notifications"
        title="Notifications"
        description="New contributions, gift reservations and updates about your page."
        actions={unread > 0 ? <MarkReadButton /> : null}
      />
      {notifications.length === 0 ? (
        <EmptyState
          icon={BellIcon}
          title="Nothing yet"
          description="When guests contribute or reserve gifts, you'll see it here — and by email."
        />
      ) : (
        <ol className="grid grid-cols-1 gap-3">
          {notifications.map((notification) => (
            <li
              key={notification.id}
              className={
                notification.isRead
                  ? "rounded-2xl border border-border bg-card p-5"
                  : "rounded-2xl border border-primary/30 bg-warm-white p-5 shadow-soft"
              }
            >
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {notification.isRead ? null : <Badge variant="primary">New</Badge>}
                {notification.title}
              </p>
              {notification.body ? (
                <p className="mt-1 text-sm text-muted-foreground">{notification.body}</p>
              ) : null}
              <p className="mt-2 text-xs text-muted-foreground">
                <time dateTime={notification.createdAt}>
                  {formatDateTime(notification.createdAt)}
                </time>
              </p>
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
