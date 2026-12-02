import Image from "next/image"
import { BookmarkCheckIcon, PackageCheckIcon, ShoppingBagIcon } from "lucide-react"

import { Section } from "@/components/layout/section"
import { siteImages } from "@/config/images"

const steps = [
  {
    icon: BookmarkCheckIcon,
    title: "Reserve it",
    description:
      "A guest reserves the gift on the couple's page, so no one else buys the same thing.",
  },
  {
    icon: ShoppingBagIcon,
    title: "Buy it from the store",
    description:
      "They follow the link and purchase it from the retailer — exactly the model the couple chose.",
  },
  {
    icon: PackageCheckIcon,
    title: "Mark it purchased",
    description:
      "Using their private reservation link, the guest lets the couple know it's on its way.",
  },
] as const

export function PhysicalGifts() {
  return (
    <Section aria-labelledby="physical-gifts-heading">
      <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <div className="relative order-last reveal lg:order-first">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-champagne sm:aspect-[5/4] lg:aspect-[4/5]">
            <Image
              src={siteImages.interiorReadingChair.src}
              alt={siteImages.interiorReadingChair.alt}
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="object-cover"
            />
          </div>
          <p className="absolute -right-2 bottom-8 max-w-[15rem] rounded-2xl bg-warm-white p-5 font-editorial text-xl leading-snug text-espresso italic shadow-lift sm:-right-6">
            The kind of gift that becomes part of home.
            <span className="mt-2 block font-sans text-xs tracking-wide text-muted-foreground not-italic">
              Reserved by one guest, enjoyed for years
            </span>
          </p>
        </div>

        <div className="flex flex-col gap-6">
          <p className="eyebrow text-primary">Physical gifts</p>
          <h2 id="physical-gifts-heading" className="text-4xl leading-[1.1] sm:text-5xl">
            Something to unwrap,{" "}
            <em className="font-editorial font-medium text-rosewood italic">
              without the duplicates
            </em>
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">
            Add the things you&rsquo;d love for your home alongside your dreams. Guests reserve a
            gift, buy it from the store, and the couple always knows what&rsquo;s been claimed.
          </p>

          <ol className="mt-2 grid gap-6">
            {steps.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-champagne-soft text-rosewood-deep">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="grid gap-1">
                  <h3 className="font-sans text-base font-semibold">{title}</h3>
                  <p className="leading-relaxed text-muted-foreground">{description}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="rounded-xl border border-dashed border-espresso/20 bg-warm-white p-4 text-sm leading-relaxed text-muted-foreground">
            Physical gifts are bought directly from the retailer. EverAfter only manages the
            reservation — we never take payment for them, and purchases confirmed by guests are
            shown as guest-confirmed.
          </p>
        </div>
      </div>
    </Section>
  )
}
