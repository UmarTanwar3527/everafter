import type { Route } from "next"

/**
 * The 7-step onboarding from PROJECT_BRIEF §8. Step 1 (registration) happens before the wedding exists;
 * `weddings.onboarding_step` stores the furthest step unlocked so couples can leave and resume.
 */

export const ONBOARDING_STEPS = [
  { step: 1, key: "account", title: "Your account", path: null },
  { step: 2, key: "couple", title: "About you two", path: "/onboarding/couple" },
  { step: 3, key: "details", title: "Wedding details", path: "/onboarding/details" },
  { step: 4, key: "customise", title: "Make it yours", path: "/onboarding/customise" },
  { step: 5, key: "first-item", title: "Your first dream", path: "/onboarding/first-item" },
  { step: 6, key: "preview", title: "Preview", path: "/onboarding/preview" },
  { step: 7, key: "publish", title: "Publish", path: "/onboarding/publish" },
] as const satisfies readonly { step: number; key: string; title: string; path: Route | null }[]

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]
export type OnboardingStepNumber = OnboardingStep["step"]

export const FIRST_ONBOARDING_STEP = 2
export const LAST_ONBOARDING_STEP = 7

export function clampStep(step: number): OnboardingStepNumber {
  const rounded = Number.isFinite(step) ? Math.trunc(step) : FIRST_ONBOARDING_STEP
  return Math.min(
    LAST_ONBOARDING_STEP,
    Math.max(FIRST_ONBOARDING_STEP, rounded)
  ) as OnboardingStepNumber
}

/** Where a couple resumes: step 2 before the wedding exists, otherwise the furthest step unlocked. */
export function resumeStep(furthest: number | null): OnboardingStepNumber {
  return furthest === null ? FIRST_ONBOARDING_STEP : clampStep(furthest)
}

export function stepPath(step: number): Route {
  const found = ONBOARDING_STEPS.find((entry) => entry.step === clampStep(step))
  return (found?.path ?? "/onboarding/couple") as Route
}

/** A step can be opened once it has been unlocked; step 2 is always available. */
export function canOpenStep(step: number, furthest: number | null): boolean {
  return step <= resumeStep(furthest)
}

/** The furthest step after completing `completed` — never moves backwards. */
export function unlockAfter(completed: number, furthest: number): OnboardingStepNumber {
  return clampStep(Math.max(furthest, completed + 1))
}

export function isOnboardingComplete(furthest: number): boolean {
  return furthest >= LAST_ONBOARDING_STEP
}
