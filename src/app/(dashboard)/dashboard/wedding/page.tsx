import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { EyeIcon } from "lucide-react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { PublishControls } from "@/components/dashboard/publish-controls"
import { SharePanel } from "@/components/dashboard/share-panel"
import { WeddingStatusBadge } from "@/components/dashboard/wedding-status-badge"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { CoupleForm } from "@/components/wedding/couple-form"
import { CustomiseForm } from "@/components/wedding/customise-form"
import { DetailsForm } from "@/components/wedding/details-form"
import { requireWedding } from "@/features/weddings/access"
import { publicWeddingUrl } from "@/features/weddings/share"
import { canManagePublishing, coupleNames, isWeddingLive } from "@/features/weddings/types"

export const metadata: Metadata = { title: "Wedding page" }

export default function WeddingPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <WeddingSettings />
    </Suspense>
  )
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 id={id}>{title}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

async function WeddingSettings() {
  const { wedding, role } = await requireWedding("/dashboard/wedding")
  const live = isWeddingLive(wedding)
  const url = publicWeddingUrl(wedding.slug)
  const names = coupleNames(wedding)

  return (
    <>
      <PageHeader
        eyebrow="Wedding page"
        title="Your wedding page"
        description="Everything guests see when they open your link. Changes are saved section by section."
        actions={
          <Button asChild variant="outline">
            <Link href="/dashboard/wedding/preview">
              <EyeIcon aria-hidden="true" />
              Preview page
            </Link>
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="grid gap-6">
          <Section
            id="couple-heading"
            title="The two of you"
            description="Your names and a photo of you together."
          >
            <CoupleForm
              mode="dashboard"
              defaultValues={{
                partnerOneName: wedding.partnerOneName,
                partnerTwoName: wedding.partnerTwoName,
                profileImage: wedding.profileImage,
              }}
            />
          </Section>
          <Section
            id="details-heading"
            title="Wedding details"
            description="Date, place and your story."
          >
            <DetailsForm
              mode="dashboard"
              defaultValues={{
                weddingDate: wedding.weddingDate ?? "",
                city: wedding.city ?? "",
                venue: wedding.venue ?? "",
                story: wedding.story ?? "",
              }}
            />
          </Section>
          <Section
            id="design-heading"
            title="Page design"
            description="Cover photo, title and a welcome note for your guests."
          >
            <CustomiseForm
              mode="dashboard"
              titlePlaceholder={names}
              defaultValues={{
                title: wedding.title ?? "",
                welcomeMessage: wedding.welcomeMessage ?? "",
                coverImage: wedding.coverImage,
              }}
            />
          </Section>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-8" aria-label="Publishing">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Visibility</h2>
              </CardTitle>
              <div>
                <WeddingStatusBadge wedding={wedding} />
              </div>
            </CardHeader>
            <CardContent className="grid gap-4">
              {wedding.suspendedAt ? (
                <Alert variant="error" title="This page has been suspended">
                  Guests can&rsquo;t open it. Please contact EverAfter support.
                </Alert>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {live
                    ? "Anyone with your link can open your page."
                    : "Only the two of you can see this page until you publish it."}
                </p>
              )}
              <PublishControls isLive={live} canPublish={canManagePublishing(role)} />
            </CardContent>
          </Card>

          {live ? (
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>Share</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <SharePanel url={url} coupleNames={names} />
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Page address</h2>
              </CardTitle>
              <CardDescription className="break-all">{url}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/settings">Change address</Link>
              </Button>
            </CardContent>
          </Card>
        </aside>
      </div>
    </>
  )
}
