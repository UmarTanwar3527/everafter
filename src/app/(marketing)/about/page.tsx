import Image from "next/image"
import type { Metadata } from "next"

import { Section, SectionHeader } from "@/components/layout/section"
import { CtaBand } from "@/components/marketing/cta-band"
import { PageIntro } from "@/components/marketing/page-intro"
import { siteImages } from "@/config/images"

export const metadata: Metadata = {
  title: "About Us",
  description:
    "EverAfter is reimagining wedding gifting in India — personal wishlists, group gifting towards real dreams, and a simple, trustworthy experience for every guest.",
  alternates: { canonical: "/about" },
}

const principles = [
  {
    title: "Emotional, not transactional",
    description: "Gifts that carry meaning, instead of guessing what a couple might need.",
  },
  {
    title: "Any amount is welcome",
    description: "Flexible contributions so every guest can take part, whatever their budget.",
  },
  {
    title: "Together, dreams get bigger",
    description: "Group gifting turns many blessings into one life-changing gift.",
  },
  {
    title: "Things to unwrap, too",
    description: "Physical gifts live alongside dreams, with reservations that prevent duplicates.",
  },
  {
    title: "No sign-up for guests",
    description: "Open a link, choose, give. Nothing stands between a guest and their blessing.",
  },
  {
    title: "Personal by design",
    description:
      "Every wedding page tells the couple's own story, in their own words and photographs.",
  },
  {
    title: "Transparent and secure",
    description: "Verified payments only, clearly disclosed fees, and no hidden surprises.",
  },
  {
    title: "Privacy first",
    description: "Couples decide what guests see. Guest details are never made public.",
  },
]

export default function AboutPage() {
  return (
    <>
      <PageIntro
        eyebrow="About EverAfter"
        title="Make their dreams part of your blessings"
        description="Indian weddings are generous by nature. EverAfter gives that generosity a beautiful home — so the gifts couples receive help build the life they're dreaming of."
        image={siteImages.mrMrsSign}
      />

      <Section aria-labelledby="story-heading">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-champagne">
            <Image
              src={siteImages.coupleBouquet.src}
              alt={siteImages.coupleBouquet.alt}
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col gap-6">
            <p className="eyebrow text-primary">Why we exist</p>
            <h2 id="story-heading" className="text-4xl leading-[1.1] sm:text-5xl">
              The thought behind every gift,{" "}
              <em className="font-editorial font-medium text-rosewood italic">finally seen</em>
            </h2>
            <div className="grid gap-5 text-lg leading-relaxed text-muted-foreground">
              <p>
                Guests want to give something that matters, but rarely know what a couple truly
                needs. Couples are grateful for every gift, yet often receive duplicates while their
                biggest dreams — a honeymoon, a first home — stay out of reach.
              </p>
              <p>
                EverAfter lets couples share what they actually dream of, and lets everyone who
                loves them contribute what feels right. Many small blessings, together, become
                something unforgettable.
              </p>
              <p className="font-editorial text-2xl leading-snug text-espresso italic">
                Your love story. Their thoughtful gifts. A lifetime of memories.
              </p>
            </div>
          </div>
        </div>
      </Section>

      <Section tone="warm" aria-labelledby="principles-heading">
        <SectionHeader
          id="principles-heading"
          eyebrow="What we believe"
          title="Eight principles behind every page"
        />
        <ul className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {principles.map((principle, index) => (
            <li key={principle.title} className="flex flex-col gap-3 bg-warm-white p-7">
              <span aria-hidden="true" className="font-editorial text-3xl text-rosewood italic">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="text-xl leading-snug">{principle.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {principle.description}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <CtaBand />
    </>
  )
}
