import type { Metadata } from "next"
import { Suspense } from "react"

import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { OnboardingSkeleton } from "@/components/onboarding/onboarding-skeleton"
import { StepHeading } from "@/components/onboarding/step-heading"
import { CustomiseForm } from "@/components/wedding/customise-form"
import { requireOnboardingStep } from "@/features/weddings/access"
import { coupleNames } from "@/features/weddings/types"

export const metadata: Metadata = { title: "Make it yours" }

export default function CustomiseStepPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <CustomiseStep />
    </Suspense>
  )
}

async function CustomiseStep() {
  const { wedding } = await requireOnboardingStep(4, "/onboarding/customise")

  return (
    <>
      <OnboardingProgress current={4} furthest={wedding.onboardingStep} />
      <StepHeading
        title="Make your page feel like you"
        description="A beautiful cover photo and a few warm words go a long way."
      />
      <CustomiseForm
        mode="onboarding"
        backHref="/onboarding/details"
        titlePlaceholder={coupleNames(wedding)}
        defaultValues={{
          title: wedding.title ?? "",
          welcomeMessage: wedding.welcomeMessage ?? "",
          coverImage: wedding.coverImage,
        }}
      />
    </>
  )
}
