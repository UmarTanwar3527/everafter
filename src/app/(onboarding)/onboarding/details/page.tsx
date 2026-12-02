import type { Metadata } from "next"
import { Suspense } from "react"

import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { OnboardingSkeleton } from "@/components/onboarding/onboarding-skeleton"
import { StepHeading } from "@/components/onboarding/step-heading"
import { DetailsForm } from "@/components/wedding/details-form"
import { requireOnboardingStep } from "@/features/weddings/access"

export const metadata: Metadata = { title: "Wedding details" }

export default function DetailsStepPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <DetailsStep />
    </Suspense>
  )
}

async function DetailsStep() {
  const { wedding } = await requireOnboardingStep(3, "/onboarding/details")

  return (
    <>
      <OnboardingProgress current={3} furthest={wedding.onboardingStep} />
      <StepHeading
        title="Tell guests about the big day"
        description="Add what you know now — everything here is optional and can be filled in later."
      />
      <DetailsForm
        mode="onboarding"
        backHref="/onboarding/couple"
        defaultValues={{
          weddingDate: wedding.weddingDate ?? "",
          city: wedding.city ?? "",
          venue: wedding.venue ?? "",
          story: wedding.story ?? "",
        }}
      />
    </>
  )
}
