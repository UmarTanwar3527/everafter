/** Placeholder while an onboarding step loads the couple's saved progress. */
export function OnboardingSkeleton() {
  return (
    <div role="status" aria-live="polite" className="grid gap-6">
      <span className="sr-only">Loading your progress…</span>
      <div className="h-1.5 w-full animate-pulse rounded-full bg-champagne" aria-hidden="true" />
      <div className="h-12 w-3/4 animate-pulse rounded-lg bg-champagne-soft" aria-hidden="true" />
      <div className="h-64 w-full animate-pulse rounded-2xl bg-champagne-soft" aria-hidden="true" />
    </div>
  )
}
