import Image from "next/image"
import Link from "next/link"
import type { Route } from "next"
import { ArrowUpRightIcon } from "lucide-react"

import { Section, SectionHeader } from "@/components/layout/section"
import { dreamCategories } from "@/content/categories"

export function DreamCategories() {
  return (
    <Section aria-labelledby="categories-heading">
      <SectionHeader
        id="categories-heading"
        eyebrow="Dream categories"
        title="Every kind of dream belongs here"
        description="From a honeymoon in the islands to the coffee machine you'll use every morning — mix big dreams and everyday gifts on one page."
      />

      <ul className="mt-16 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 lg:gap-6">
        {dreamCategories.map((category) => (
          <li key={category.slug} className="reveal">
            <Link
              href={`/inspiration#${category.slug}` as Route}
              className="group/category relative block aspect-[3/4] overflow-hidden rounded-2xl bg-champagne sm:aspect-[4/5]"
            >
              <Image
                src={category.image.src}
                alt={category.image.alt}
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 30vw, 50vw"
                className="object-cover transition-transform duration-700 ease-elegant group-hover/category:scale-105"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-espresso-deep/85 via-espresso-deep/20 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-4 sm:p-6">
                <h3 className="flex items-start justify-between gap-2 text-xl leading-tight text-warm-white sm:text-2xl">
                  {category.name}
                  <ArrowUpRightIcon
                    aria-hidden="true"
                    className="mt-1 size-5 shrink-0 opacity-70 transition-transform group-hover/category:translate-x-0.5 group-hover/category:-translate-y-0.5"
                  />
                </h3>
                <p className="hidden text-sm leading-relaxed text-warm-white/85 sm:block">
                  {category.description}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}
