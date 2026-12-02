import type { Metadata } from "next"
import { Suspense } from "react"

import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { OnboardingSkeleton } from "@/components/onboarding/onboarding-skeleton"
import { StepHeading } from "@/components/onboarding/step-heading"
import { CoupleForm } from "@/components/wedding/couple-form"
import { requireOnboardingSession } from "@/features/weddings/access"

export const metadata: Metadata = { title: "About you two" }

export default function CoupleStepPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <CoupleStep />
    </Suspense>
  )
}

async function CoupleStep() {
  const { user, context } = await requireOnboardingSession("/onboarding/couple")
  const wedding = context?.wedding
  // New couples: suggest their own first name from sign-up.
  const firstName = user.fullName?.split(/\s+/)[0] ?? ""

  return (
    <>
      <OnboardingProgress current={2} furthest={wedding?.onboardingStep ?? null} />
      <StepHeading
        title="Let's start with the two of you"
        description="Your names appear at the top of your wedding page. You can change everything later."
      />
      <CoupleForm
        mode="onboarding"
        defaultValues={{
          partnerOneName: wedding?.partnerOneName ?? firstName,
          partnerTwoName: wedding?.partnerTwoName ?? "",
          profileImage: wedding?.profileImage ?? null,
        }}
      />
    </>
  )
}
