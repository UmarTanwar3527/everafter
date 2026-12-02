import Image from "next/image"
import Link from "next/link"
import { ArrowRightIcon, CheckIcon } from "lucide-react"

import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FundingProgress } from "@/components/wishlist/funding-progress"
import { siteImages } from "@/config/images"
import { sampleWishlist, type SampleCashDream } from "@/content/sample-wishlist"

const heroDream = sampleWishlist.find(
  (item): item is SampleCashDream => item.type === "cash" && item.id === "sample-singapore"
)

const promises = [
  "Guests give without signing up",
  "Group gifts for big dreams",
  "Physical gifts too",
]

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden">
      {/* Soft champagne wash behind the photograph */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 right-0 hidden w-[42%] rounded-bl-[4rem] bg-champagne-soft lg:block"
      />

      <Container className="relative grid items-center gap-14 pt-10 pb-24 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:pt-20 lg:pb-32">
        <div className="flex animate-in flex-col gap-7 duration-1000 ease-elegant fill-mode-both fade-in slide-in-from-bottom-4 motion-reduce:animate-none">
          <p className="eyebrow text-primary">Wedding wishlists, reimagined</p>
          <h1
            id="hero-heading"
            className="text-[2.75rem] leading-[1.04] sm:text-6xl lg:text-[4.5rem] xl:text-[5rem]"
          >
            Give them something they&rsquo;ll remember{" "}
            <em className="font-editorial font-medium text-rosewood italic">forever.</em>
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
            Turn traditional wedding gifts into meaningful dreams, experiences and beautiful
            beginnings.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/register">
                Create Your Wedding Wishlist
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/how-it-works">See How It Works</Link>
            </Button>
          </div>
          <ul className="flex flex-col gap-2.5 pt-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-6">
            {promises.map((promise) => (
              <li key={promise} className="flex items-center gap-2">
                <CheckIcon className="size-4 text-sage-deep" aria-hidden="true" />
                {promise}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-xl animate-in delay-200 duration-1000 ease-elegant fill-mode-both zoom-in-95 fade-in motion-reduce:animate-none lg:max-w-none">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-champagne shadow-lift">
            <Image
              src={siteImages.heroHennaHands.src}
              alt={siteImages.heroHennaHands.alt}
              fill
              preload
              placeholder="blur"
              quality={75}
              sizes="(min-width: 1280px) 600px, (min-width: 1024px) 45vw, (min-width: 640px) 576px, 100vw"
              className="object-cover object-[45%_50%]"
            />
          </div>

          <div className="absolute top-10 -left-10 hidden size-40 overflow-hidden rounded-full border-[10px] border-background shadow-soft xl:block">
            <Image
              src={siteImages.ringsBouquet.src}
              alt=""
              fill
              sizes="160px"
              placeholder="blur"
              className="object-cover"
            />
          </div>

          {heroDream ? (
            <div className="absolute inset-x-4 -bottom-10 rounded-2xl border border-border bg-warm-white/95 p-5 shadow-lift backdrop-blur-md sm:inset-x-auto sm:right-6 sm:w-80 lg:right-auto lg:-left-12">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
                  A dream in progress
                </p>
                <Badge variant="sample">Sample</Badge>
              </div>
              <p className="mb-4 font-heading text-xl">{heroDream.title}</p>
              <FundingProgress
                raised={heroDream.raised}
                target={heroDream.target}
                contributors={heroDream.contributors}
              />
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  )
}
