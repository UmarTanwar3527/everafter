import { cn } from "cn"

/** Shared presentation for not-found, error and other full-page status states. */
export function StatusMessage({
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  eyebrow: string
  title: string
  description: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-xl flex-col items-center gap-5 px-5 py-24 text-center sm:py-32",
        className
      )}
    >
      <p className="eyebrow text-primary">{eyebrow}</p>
      <h1 className="text-4xl leading-tight sm:text-5xl">{title}</h1>
      <p className="text-lg leading-relaxed text-muted-foreground">{description}</p>
      {children ? <div className="mt-4 flex flex-col gap-3 sm:flex-row">{children}</div> : null}
    </div>
  )
}
