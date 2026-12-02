/** Placeholder for guest flow pages while the item and live limits load. */
export function GuestFlowSkeleton({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
      <span className="sr-only">{label}</span>
      <div className="h-[28rem] animate-pulse rounded-3xl bg-champagne-soft" aria-hidden="true" />
      <div
        className="h-[28rem] animate-pulse rounded-3xl bg-champagne-soft/70"
        aria-hidden="true"
      />
    </div>
  )
}
