import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { PartyPopperIcon } from "lucide-react"

import { PublishControls } from "@/components/dashboard/publish-controls"
import { SharePanel } from "@/components/dashboard/share-panel"
import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { OnboardingSkeleton } from "@/components/onboarding/onboarding-skeleton"
import { StepHeading } from "@/components/onboarding/step-heading"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { SlugForm } from "@/components/wedding/slug-form"
import { publicEnv } from "@/config/public-env"
import { requireOnboardingStep } from "@/features/weddings/access"
import { publicWeddingUrl } from "@/features/weddings/share"
import { canManagePublishing, coupleNames, isWeddingLive } from "@/features/weddings/types"

export const metadata: Metadata = { title: "Publish" }

export default function PublishStepPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <PublishStep />
    </Suspense>
  )
}

async function PublishStep() {
  const { wedding, role } = await requireOnboardingStep(7, "/onboarding/publish")
  const live = isWeddingLive(wedding)
  const canPublish = canManagePublishing(role)

  if (live) {
    return (
      <>
        <OnboardingProgress current={7} furthest={wedding.onboardingStep} />
        <div className="flex flex-col items-center gap-5 text-center">
          <span className="inline-flex size-16 items-center justify-center rounded-full bg-success-soft">
            <PartyPopperIcon className="size-7 text-success" aria-hidden="true" />
          </span>
          <h1 className="text-4xl leading-tight sm:text-5xl">Your page is live</h1>
          <p className="max-w-lg text-lg text-muted-foreground">
            Share it with family and friends. You can keep adding dreams and editing your page from
            your dashboard.
          </p>
        </div>
        <Card className="mx-auto mt-10 max-w-xl">
          <CardContent>
            <SharePanel url={publicWeddingUrl(wedding.slug)} coupleNames={coupleNames(wedding)} />
          </CardContent>
        </Card>
        <div className="mt-10 flex justify-center">
          <Button asChild size="lg">
            <Link href="/dashboard">Go to your dashboard</Link>
          </Button>
        </div>
      </>
    )
  }

  return (
    <>
      <OnboardingProgress current={7} furthest={wedding.onboardingStep} />
      <StepHeading
        title="Choose your link and publish"
        description="This is the address you'll share on WhatsApp. Pick something short and easy to type."
      />
      <div className="grid gap-6">
        <Card>
          <CardContent>
            <SlugForm
              currentSlug={wedding.slug}
              baseUrl={`${publicEnv.appUrl.replace(/\/+$/, "")}/w/`}
              isLive={false}
              disabled={!canPublish}
            />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="grid gap-4">
            <p className="text-muted-foreground">
              Publishing makes your page visible to anyone with the link. Search engines won&rsquo;t
              list it unless you allow it in Privacy settings.
            </p>
            <PublishControls isLive={false} canPublish={canPublish} />
          </CardContent>
        </Card>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button asChild variant="ghost">
            <Link href="/onboarding/preview">Back</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">I&rsquo;ll publish later</Link>
          </Button>
        </div>
      </div>
    </>
  )
}
