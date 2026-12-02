/** Heading for an onboarding step. */
export function StepHeading({
  title,
  description,
}: {
  title: string
  description: React.ReactNode
}) {
  return (
    <div className="mb-8 grid gap-3">
      <h1 className="text-4xl leading-tight sm:text-5xl">{title}</h1>
      <p className="text-lg text-muted-foreground">{description}</p>
    </div>
  )
}
