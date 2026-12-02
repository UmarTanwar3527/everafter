import { cn } from "cn"

/** Title block at the top of every dashboard page. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string
  title: React.ReactNode
  description?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "mb-8 flex flex-col gap-5 sm:mb-10 lg:flex-row lg:items-end lg:justify-between",
        className
      )}
    >
      <div className="grid max-w-2xl gap-3">
        {eyebrow ? <p className="eyebrow text-primary">{eyebrow}</p> : null}
        <h1 className="text-4xl leading-tight sm:text-5xl">{title}</h1>
        {description ? <p className="text-muted-foreground sm:text-lg">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  )
}
