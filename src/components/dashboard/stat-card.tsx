import { cn } from "cn"

/** One overview figure. Values always come from the database — never placeholders. */
export function StatCard({
  label,
  value,
  detail,
  emphasis = false,
  className,
}: {
  label: string
  value: React.ReactNode
  detail?: React.ReactNode
  emphasis?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-2xl border border-border p-5 shadow-soft",
        emphasis ? "bg-espresso text-warm-white" : "bg-card",
        className
      )}
    >
      <dt className={cn("text-sm", emphasis ? "text-warm-white/80" : "text-muted-foreground")}>
        {label}
      </dt>
      <dd className="font-heading text-3xl leading-none tabular-nums">{value}</dd>
      {detail ? (
        <dd className={cn("text-xs", emphasis ? "text-warm-white/75" : "text-muted-foreground")}>
          {detail}
        </dd>
      ) : null}
    </div>
  )
}
