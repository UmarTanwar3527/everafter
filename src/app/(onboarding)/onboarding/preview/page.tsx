import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { ContinueStepButton } from "@/components/onboarding/continue-step-button"
import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { OnboardingSkeleton } from "@/components/onboarding/onboarding-skeleton"
import { Button } from "@/components/ui/button"
import { WeddingPageView } from "@/components/wedding/wedding-page-view"
import { requireOnboardingStep } from "@/features/weddings/access"
import { getWeddingPreview } from "@/features/weddings/queries"

export const metadata: Metadata = { title: "Preview" }

export default function PreviewStepPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <PreviewStep />
    </Suspense>
  )
}

async function PreviewStep() {
  const { wedding } = await requireOnboardingStep(6, "/onboarding/preview")
  const view = await getWeddingPreview(wedding.id)

  return (
    <>
      <OnboardingProgress current={6} furthest={wedding.onboardingStep} />
      <div className="mb-8 grid gap-3">
        <p className="font-heading text-4xl leading-tight sm:text-5xl">Here&rsquo;s your page</p>
        <p className="text-lg text-muted-foreground">
          This is exactly what guests will see. Nobody else can see it until you publish.
        </p>
      </div>

      {/* Full-bleed preview frame; the wedding title inside is the page's h1, as guests see it. */}
      <div className="relative left-1/2 w-[min(100vw-2.5rem,72rem)] -translate-x-1/2 overflow-hidden rounded-3xl border border-border shadow-lift">
        {view ? (
          <WeddingPageView view={view} />
        ) : (
          <p className="p-10 text-center text-muted-foreground">
            We couldn&rsquo;t load your preview. Please refresh the page.
          </p>
        )}
      </div>

      <div className="mt-10 flex flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
        <Button asChild variant="ghost">
          <Link href="/onboarding/customise">Make changes</Link>
        </Button>
        <ContinueStepButton step={6} label="Looks good" />
      </div>
    </>
  )
}
