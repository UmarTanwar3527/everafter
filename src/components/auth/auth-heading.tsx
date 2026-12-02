export function AuthHeading({
  title,
  description,
}: {
  title: string
  description: React.ReactNode
}) {
  return (
    <div className="mb-8 grid gap-3">
      <h1 className="text-4xl leading-tight sm:text-[2.75rem]">{title}</h1>
      <p className="leading-relaxed text-muted-foreground">{description}</p>
    </div>
  )
}
