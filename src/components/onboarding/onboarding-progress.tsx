import Link from "next/link"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"

import { LAST_ONBOARDING_STEP, ONBOARDING_STEPS, canOpenStep } from "@/features/weddings/onboarding"

/**
 * Step indicator for onboarding: all seven steps, so "Step 4 of 7" lines up with the fourth bar.
 * Step 1 (the account) is always done by the time onboarding shows. Unlocked steps are links so
 * couples can go back and edit; the current step is marked with aria-current.
 */
export function OnboardingProgress({
  current,
  furthest,
}: {
  current: number
  furthest: number | null
}) {
  return (
    <nav aria-label="Setup progress" className="mb-10">
      <p className="mb-4 text-sm font-medium text-muted-foreground">
        Step {current} of {LAST_ONBOARDING_STEP}
      </p>
      <ol className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {ONBOARDING_STEPS.map((step) => {
          const isCurrent = step.step === current
          const done = !isCurrent && step.step < Math.max(current, furthest ?? 0)
          const reachable = canOpenStep(step.step, furthest) && !isCurrent
          const bar = (
            <span
              className={cn(
                "block h-1.5 rounded-full",
                isCurrent ? "bg-primary" : done ? "bg-rosewood/60" : "bg-champagne"
              )}
            />
          )
          const label = (
            <span
              className={cn(
                "mt-2 hidden items-start gap-1 text-xs leading-snug sm:flex",
                isCurrent ? "font-medium text-foreground" : "text-muted-foreground"
              )}
            >
              {done ? (
                <CheckIcon className="mt-0.5 size-3 shrink-0 text-success" aria-hidden="true" />
              ) : null}
              {step.title}
            </span>
          )
          return (
            <li key={step.key} aria-current={isCurrent ? "step" : undefined}>
              {reachable && step.path ? (
                <Link href={step.path} className="block rounded-sm hover:opacity-80">
                  {bar}
                  {label}
                  <span className="sr-only">
                    {step.title}
                    {done ? " (completed)" : ""}
                  </span>
                </Link>
              ) : (
                <span className="block">
                  {bar}
                  {label}
                  <span className="sr-only">
                    {step.title}
                    {isCurrent ? " (current step)" : done ? " (completed)" : " (not started)"}
                  </span>
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
