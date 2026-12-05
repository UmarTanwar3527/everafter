import Link from "next/link"
import { ExternalLinkIcon, LogOutIcon } from "lucide-react"

import { WeddingStatusBadge } from "@/components/dashboard/wedding-status-badge"
import { WeddingSwitcher } from "@/components/dashboard/wedding-switcher"
import { Button } from "@/components/ui/button"
import { signOutAction } from "@/features/auth/actions"
import { getCurrentProfile } from "@/features/auth/session"
import { getWeddingContextForUser, getWeddingMemberships } from "@/features/weddings/queries"
import { isWeddingLive, publicWeddingPath, weddingDisplayTitle } from "@/features/weddings/types"

/**
 * Signed-in account summary for the dashboard chrome. Reads the session, so it always renders inside
 * <Suspense>. Pages do their own authorisation; this only displays.
 */
export async function DashboardAccount() {
  const profile = await getCurrentProfile()
  if (!profile) return null
  const [context, memberships] = await Promise.all([
    getWeddingContextForUser(profile.id),
    getWeddingMemberships(profile.id),
  ])
  const wedding = context?.wedding

  return (
    <div className="grid w-full grid-cols-1 gap-4">
      {wedding ? (
        <div className="grid grid-cols-1 gap-2">
          <p className="truncate font-heading text-lg leading-tight">
            {weddingDisplayTitle(wedding)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <WeddingStatusBadge wedding={wedding} />
            {isWeddingLive(wedding) ? (
              <Link
                href={publicWeddingPath(wedding.slug)}
                target="_blank"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                View page
                <ExternalLinkIcon className="size-3" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </Link>
            ) : null}
          </div>
          {memberships.length > 1 ? (
            <WeddingSwitcher weddings={memberships} currentWeddingId={wedding.id} />
          ) : null}
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-3">
        <p
          className="min-w-0 truncate text-sm text-muted-foreground"
          title={profile.email ?? undefined}
        >
          {profile.fullName ?? profile.email}
        </p>
        <form action={signOutAction}>
          <Button type="submit" variant="ghost" size="sm">
            <LogOutIcon aria-hidden="true" />
            Sign out
          </Button>
        </form>
      </div>
    </div>
  )
}

export function DashboardAccountSkeleton() {
  return (
    <div className="grid w-full gap-3" aria-hidden="true">
      <div className="h-5 w-40 animate-pulse rounded bg-champagne-soft" />
      <div className="h-4 w-24 animate-pulse rounded bg-champagne-soft" />
    </div>
  )
}
