import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowRightIcon, EyeIcon, PencilIcon, PlusIcon, SparklesIcon } from "lucide-react"

import { ActivityList } from "@/components/dashboard/activity-list"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { EmptyState } from "@/components/dashboard/empty-state"
import { PageHeader } from "@/components/dashboard/page-header"
import { PublishControls } from "@/components/dashboard/publish-controls"
import { SharePanel } from "@/components/dashboard/share-panel"
import { StatCard } from "@/components/dashboard/stat-card"
import { WeddingStatusBadge } from "@/components/dashboard/wedding-status-badge"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ItemFundingSummary } from "@/components/wishlist/item-funding-summary"
import { ItemThumbnail } from "@/components/wishlist/item-thumbnail"
import { requireWedding } from "@/features/weddings/access"
import {
  isOnboardingComplete,
  LAST_ONBOARDING_STEP,
  resumeStep,
  stepPath,
} from "@/features/weddings/onboarding"
import { getUnreadNotificationCount } from "@/features/notifications/queries"
import { getWeddingActivity, getWeddingStats } from "@/features/weddings/queries"
import { publicWeddingUrl } from "@/features/weddings/share"
import {
  canManagePublishing,
  coupleNames,
  isWeddingLive,
  weddingDisplayTitle,
} from "@/features/weddings/types"
import { getDashboardWishlist } from "@/features/wishlist/queries"
import { formatWeddingDate } from "@/lib/dates"
import { mediaUrl } from "@/lib/media"
import { formatINR } from "@/lib/money"

export const metadata: Metadata = { title: "Overview" }

export default function DashboardOverviewPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Overview />
    </Suspense>
  )
}

async function Overview() {
  const { wedding, role, user } = await requireWedding("/dashboard")
  const [stats, activity, items, unread] = await Promise.all([
    getWeddingStats(wedding.id),
    getWeddingActivity(wedding.id, 8),
    getDashboardWishlist(wedding.id),
    getUnreadNotificationCount(),
  ])

  const live = isWeddingLive(wedding)
  const firstName = user.fullName?.split(/\s+/)[0]
  const openItems = items.filter((item) => item.status !== "archived")
  const cover = mediaUrl(wedding.coverImage)
  const date = formatWeddingDate(wedding.weddingDate)
  const onboardingDone = isOnboardingComplete(wedding.onboardingStep)

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
        description={
          <span className="inline-flex flex-wrap items-center gap-3">
            {weddingDisplayTitle(wedding)}
            {date ? <span aria-hidden="true">·</span> : null}
            {date}
            <WeddingStatusBadge wedding={wedding} />
          </span>
        }
        actions={
          <Button asChild variant="outline">
            <Link href="/dashboard/wedding/preview">
              <EyeIcon aria-hidden="true" />
              Preview page
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4">
        {!onboardingDone ? (
          <Alert variant="warning" title="Finish setting up your page">
            <span className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              You&rsquo;re on step {resumeStep(wedding.onboardingStep)} of {LAST_ONBOARDING_STEP}.
              Pick up where you left off — everything so far is saved.
              <Button asChild size="sm">
                <Link href={stepPath(wedding.onboardingStep)}>
                  Continue setup
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
            </span>
          </Alert>
        ) : null}
        {unread > 0 ? (
          <Alert
            variant="success"
            title={`${unread} new ${unread === 1 ? "notification" : "notifications"}`}
          >
            <Link
              href="/dashboard/notifications"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              See what&rsquo;s new
            </Link>
          </Alert>
        ) : null}
        {stats.includesTestData ? (
          <Alert title="Includes simulated test contributions">
            Some figures come from the test payment adapter (development only). Real payments are
            never mixed with test data.
          </Alert>
        ) : null}
      </div>

      <section aria-labelledby="stats-heading" className="mt-8">
        <h2 id="stats-heading" className="sr-only">
          At a glance
        </h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            emphasis
            label="Verified contributions"
            value={formatINR(stats.totalRaised)}
            detail={`${stats.contributionCount} ${stats.contributionCount === 1 ? "contribution" : "contributions"} · refunds deducted`}
          />
          <StatCard
            label="Contributors"
            value={stats.contributorCount}
            detail="Loved ones who gave"
          />
          <StatCard
            label="Wishlist items"
            value={stats.itemCount}
            detail={`${stats.dreamCount} ${stats.dreamCount === 1 ? "dream" : "dreams"} · ${stats.giftCount} ${stats.giftCount === 1 ? "gift" : "gifts"}`}
          />
          <StatCard
            label="Dreams fully funded"
            value={`${stats.dreamsFunded} of ${stats.dreamCount}`}
          />
          <StatCard
            label="Still to raise"
            value={formatINR(stats.remainingFunding)}
            detail="Across open dreams"
          />
          <StatCard label="Gifts reserved" value={stats.giftsReserved} />
          <StatCard
            label="Gifts purchased"
            value={stats.giftsPurchased}
            detail="As confirmed by guests"
          />
        </dl>
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Recent activity</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityList entries={activity} />
            {activity.length > 0 ? (
              <Button asChild variant="link" className="mt-6">
                <Link href="/dashboard/contributions">See all contributions</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{live ? "Share your page" : "Your page isn't live yet"}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {live ? (
                <SharePanel
                  url={publicWeddingUrl(wedding.slug)}
                  coupleNames={coupleNames(wedding)}
                />
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Publish your page to get a link you can share on WhatsApp. Until then, only the
                    two of you can see it.
                  </p>
                  <PublishControls isLive={false} canPublish={canManagePublishing(role)} />
                </>
              )}
            </CardContent>
          </Card>

          <Card className="pt-0">
            <div className="relative aspect-[16/9] bg-gradient-to-br from-rosewood-deep via-espresso to-espresso-deep">
              {cover ? (
                <Image
                  src={cover}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 400px, 100vw"
                  className="object-cover"
                />
              ) : null}
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-espresso-deep/85 to-transparent p-5">
                <p className="font-heading text-2xl text-warm-white">
                  {weddingDisplayTitle(wedding)}
                </p>
              </div>
            </div>
            <CardContent className="flex flex-wrap gap-3">
              <Button asChild size="sm">
                <Link href="/dashboard/wedding/preview">
                  <EyeIcon aria-hidden="true" />
                  Preview
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link href="/dashboard/wedding">
                  <PencilIcon aria-hidden="true" />
                  Edit page
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <section aria-labelledby="wishlist-heading" className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 id="wishlist-heading" className="text-3xl">
            Wishlist
          </h2>
          {openItems.length > 0 ? (
            <Button asChild variant="link">
              <Link href="/dashboard/wishlist">
                Manage wishlist
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
          ) : null}
        </div>
        {openItems.length > 0 ? (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {openItems.slice(0, 6).map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft"
              >
                <ItemThumbnail imageUrl={item.imageUrl} itemType={item.itemType} />
                <div className="grid min-w-0 flex-1 grid-cols-1 gap-1.5">
                  <Link
                    href={`/dashboard/wishlist/${item.id}/edit`}
                    className="truncate font-heading text-lg leading-tight hover:text-primary"
                  >
                    {item.title}
                  </Link>
                  <ItemFundingSummary item={item} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={SparklesIcon}
            title="Add your first dream"
            description="A honeymoon, a first home, a coffee machine — add the things you'd love, and guests can give towards them."
            action={
              <Button asChild>
                <Link href="/dashboard/wishlist/new">
                  <PlusIcon aria-hidden="true" />
                  Add to wishlist
                </Link>
              </Button>
            }
          />
        )}
      </section>
    </>
  )
}
