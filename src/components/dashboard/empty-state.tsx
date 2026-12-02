import { cn } from "cn"
import type { LucideIcon } from "lucide-react"

/** Friendly empty state with a single next step. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-4 rounded-2xl border border-dashed border-espresso/25 bg-warm-white/60 px-6 py-14 text-center",
        className
      )}
    >
      <span className="inline-flex size-14 items-center justify-center rounded-full bg-champagne-soft">
        <Icon className="size-6 text-rosewood-deep" aria-hidden="true" />
      </span>
      <h2 className="font-heading text-2xl">{title}</h2>
      <p className="max-w-md text-muted-foreground">{description}</p>
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  )
}
