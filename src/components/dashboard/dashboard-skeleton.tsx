/** Loading state for dashboard pages while the session and data stream in. */
export function DashboardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="grid gap-8">
      <span className="sr-only">Loading…</span>
      <div className="grid gap-3" aria-hidden="true">
        <div className="h-3 w-24 animate-pulse rounded bg-champagne" />
        <div className="h-10 w-72 max-w-full animate-pulse rounded-lg bg-champagne-soft" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-champagne-soft" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl bg-champagne-soft" />
        ))}
      </div>
      <div className="grid gap-3" aria-hidden="true">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="h-20 animate-pulse rounded-2xl bg-champagne-soft" />
        ))}
      </div>
    </div>
  )
}
