import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Suspense } from "react"

import { OnboardingSkeleton } from "@/components/onboarding/onboarding-skeleton"
import { requireOnboardingSession } from "@/features/weddings/access"
import { isOnboardingComplete, resumeStep, stepPath } from "@/features/weddings/onboarding"
import { isWeddingLive } from "@/features/weddings/types"

export const metadata: Metadata = { title: "Welcome" }

/** Resumes onboarding at the furthest step reached (or the dashboard once the page is live). */
export default function OnboardingIndexPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <Resume />
    </Suspense>
  )
}

async function Resume(): Promise<never> {
  const { context } = await requireOnboardingSession("/onboarding")
  const wedding = context?.wedding
  if (wedding && isOnboardingComplete(wedding.onboardingStep) && isWeddingLive(wedding)) {
    redirect("/dashboard")
  }
  redirect(stepPath(resumeStep(wedding?.onboardingStep ?? null)))
}
