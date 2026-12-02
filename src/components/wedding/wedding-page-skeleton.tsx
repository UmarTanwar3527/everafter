/** Static-shell placeholder for guest wedding pages while the couple's data streams in. */
export function WeddingPageSkeleton({ label = "Loading the wedding page…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div className="h-[28rem] animate-pulse bg-espresso/80 sm:h-[34rem]" aria-hidden="true" />
      <div className="mx-auto grid max-w-7xl gap-6 px-5 py-16 md:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-96 animate-pulse rounded-2xl bg-champagne-soft" />
        ))}
      </div>
    </div>
  )
}
