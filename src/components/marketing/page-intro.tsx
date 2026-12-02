import Image from "next/image"
import { cn } from "cn"

import { Container } from "@/components/layout/container"
import type { SiteImage } from "@/config/images"

interface PageIntroProps {
  eyebrow: string
  title: React.ReactNode
  description?: React.ReactNode
  image?: SiteImage
  children?: React.ReactNode
  className?: string
}

/** Editorial header for marketing sub-pages. */
export function PageIntro({
  eyebrow,
  title,
  description,
  image,
  children,
  className,
}: PageIntroProps) {
  return (
    <section className={cn("border-b border-border bg-warm-white", className)}>
      <Container
        className={cn(
          "grid gap-12 py-16 sm:py-20 lg:py-24",
          image && "items-center lg:grid-cols-[1.1fr_1fr] lg:gap-16"
        )}
      >
        <div className="flex max-w-2xl animate-in flex-col gap-5 duration-700 fill-mode-both fade-in slide-in-from-bottom-3 motion-reduce:animate-none">
          <p className="eyebrow text-primary">{eyebrow}</p>
          <h1 className="text-[2.6rem] leading-[1.06] sm:text-6xl">{title}</h1>
          {description ? (
            <p className="text-lg leading-relaxed text-muted-foreground sm:text-xl">
              {description}
            </p>
          ) : null}
          {children}
        </div>
        {image ? (
          <div className="relative aspect-[5/4] overflow-hidden rounded-[2rem] bg-champagne shadow-soft">
            <Image
              src={image.src}
              alt={image.alt}
              fill
              preload
              placeholder="blur"
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}
      </Container>
    </section>
  )
}
