import { cn } from "cn"

import { Container } from "@/components/layout/container"

interface SectionProps extends React.ComponentProps<"section"> {
  tone?: "default" | "warm" | "champagne" | "dark"
  containerClassName?: string
  /** Render children without the standard container (for full-bleed layouts). */
  bleed?: boolean
}

const tones = {
  default: "bg-background",
  warm: "bg-warm-white",
  champagne: "bg-champagne-soft",
  dark: "bg-espresso text-warm-white",
} as const

export function Section({
  tone = "default",
  className,
  containerClassName,
  bleed = false,
  children,
  ...props
}: SectionProps) {
  return (
    <section className={cn("py-20 sm:py-24 lg:py-32", tones[tone], className)} {...props}>
      {bleed ? children : <Container className={containerClassName}>{children}</Container>}
    </section>
  )
}

interface SectionHeaderProps {
  eyebrow?: string
  title: React.ReactNode
  description?: React.ReactNode
  align?: "left" | "center"
  /** Heading level; sections default to h2. */
  as?: "h1" | "h2"
  tone?: "default" | "light"
  className?: string
  id?: string
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "center",
  as: Heading = "h2",
  tone = "default",
  className,
  id,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex max-w-2xl flex-col gap-4",
        align === "center" && "mx-auto items-center text-center",
        className
      )}
    >
      {eyebrow ? (
        <p className={cn("eyebrow", tone === "light" ? "text-champagne" : "text-primary")}>
          {eyebrow}
        </p>
      ) : null}
      <Heading
        id={id}
        className={cn("text-4xl leading-[1.1] sm:text-5xl", tone === "light" && "text-warm-white")}
      >
        {title}
      </Heading>
      {description ? (
        <p
          className={cn(
            "text-lg leading-relaxed text-muted-foreground",
            tone === "light" && "text-warm-white/85"
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  )
}
