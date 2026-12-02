import type { Metadata } from "next"
import { Suspense } from "react"

import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { ContinueStepButton } from "@/components/onboarding/continue-step-button"
import { OnboardingSkeleton } from "@/components/onboarding/onboarding-skeleton"
import { StepHeading } from "@/components/onboarding/step-heading"
import { Alert } from "@/components/ui/alert"
import { ItemForm } from "@/components/wishlist/item-form"
import { requireOnboardingStep } from "@/features/weddings/access"
import { newItemDefaults } from "@/features/wishlist/form-defaults"
import { getCategories, getDashboardWishlist } from "@/features/wishlist/queries"

export const metadata: Metadata = { title: "Your first dream" }

export default function FirstItemStepPage() {
  return (
    <Suspense fallback={<OnboardingSkeleton />}>
      <FirstItemStep />
    </Suspense>
  )
}

async function FirstItemStep() {
  const { wedding } = await requireOnboardingStep(5, "/onboarding/first-item")
  const [categories, items] = await Promise.all([getCategories(), getDashboardWishlist(wedding.id)])
  const existing = items.filter((item) => item.status !== "archived")

  return (
    <>
      <OnboardingProgress current={5} furthest={wedding.onboardingStep} />
      <StepHeading
        title="Add your first dream"
        description="Something guests can give towards together — a honeymoon, a first home — or a gift they can reserve. You can add more any time."
      />
      {existing.length > 0 ? (
        <div className="mb-10 grid gap-4">
          <Alert variant="success" title="Your wishlist has started">
            You have {existing.length} {existing.length === 1 ? "item" : "items"} already:{" "}
            {existing
              .slice(0, 3)
              .map((item) => item.title)
              .join(", ")}
            {existing.length > 3 ? "…" : ""}. Add another below, or continue.
          </Alert>
          <ContinueStepButton step={5} label="Continue to preview" />
        </div>
      ) : null}
      <ItemForm
        onboarding
        defaultValues={newItemDefaults("cash", wedding)}
        categories={categories}
        successHref="/onboarding/preview"
        cancelHref="/onboarding/customise"
        submitLabel="Add and continue"
      />
    </>
  )
}
