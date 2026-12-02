import Image from "next/image"
import type { Metadata } from "next"

import { Container } from "@/components/layout/container"
import { Section } from "@/components/layout/section"
import { CtaBand } from "@/components/marketing/cta-band"
import { PageIntro } from "@/components/marketing/page-intro"
import { Badge } from "@/components/ui/badge"
import { siteImages } from "@/config/images"
import { dreamCategories } from "@/content/categories"
import { cn } from "cn"

export const metadata: Metadata = {
  title: "Wishlist Inspiration",
  description:
    "Ideas for your wedding wishlist — honeymoons, a first home, experiences, home essentials, gadgets and the dreams that are uniquely yours.",
  alternates: { canonical: "/inspiration" },
}

export default function InspirationPage() {
  return (
    <>
      <PageIntro
        eyebrow="Explore inspiration"
        title="Ideas for a wishlist that feels like you"
        description="Mix big, group-funded dreams with everyday gifts. Here are some favourites to get you started."
        image={siteImages.aisleFlorals}
      >
        <nav aria-label="Categories" className="pt-2">
          <ul className="flex flex-wrap gap-2">
            {dreamCategories.map((category) => (
              <li key={category.slug}>
                <a
                  href={`#${category.slug}`}
                  className="inline-flex rounded-full border border-espresso/15 bg-background px-4 py-2 text-sm font-medium transition-colors hover:border-espresso/40"
                >
                  {category.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </PageIntro>

      {dreamCategories.map((category, index) => (
        <Section
          key={category.slug}
          id={category.slug}
          tone={index % 2 === 0 ? "default" : "warm"}
          aria-labelledby={`${category.slug}-heading`}
          className="scroll-mt-20"
        >
          <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
            <div
              className={cn(
                "flex flex-col gap-6 lg:sticky lg:top-28",
                index % 2 === 1 && "lg:order-last"
              )}
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] bg-champagne">
                <Image
                  src={category.image.src}
                  alt={category.image.alt}
                  fill
                  placeholder="blur"
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover"
                />
              </div>
              <div className="grid gap-3">
                <h2 id={`${category.slug}-heading`} className="text-4xl leading-tight">
                  {category.name}
                </h2>
                <p className="text-lg leading-relaxed text-muted-foreground">
                  {category.description}
                </p>
              </div>
            </div>

            <ul className="grid gap-4 sm:grid-cols-2">
              {category.ideas.map((idea) => (
                <li
                  key={idea.title}
                  className="flex reveal flex-col gap-3 rounded-2xl border border-border bg-card p-6 shadow-soft"
                >
                  <Badge variant={idea.type === "Cash dream" ? "default" : "success"}>
                    {idea.type}
                  </Badge>
                  <h3 className="text-2xl leading-snug">{idea.title}</h3>
                  <p className="leading-relaxed text-muted-foreground">{idea.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </Section>
      ))}

      <Section tone="champagne">
        <Container size="narrow" className="text-center">
          <p className="font-editorial text-3xl leading-snug text-espresso italic sm:text-4xl">
            &ldquo;We are not building another gift registry. We are building a place where people
            come together to make someone&rsquo;s dreams come true.&rdquo;
          </p>
          <p className="mt-5 text-sm tracking-wide text-muted-foreground">
            The EverAfter philosophy
          </p>
        </Container>
      </Section>

      <CtaBand title="Found a dream worth sharing?" />
    </>
  )
}
