import Link from "next/link"
import { ArrowRightIcon, CalendarHeartIcon, MapPinIcon } from "lucide-react"

import { Section } from "@/components/layout/section"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DreamCard } from "@/components/wishlist/dream-card"
import { GiftCard } from "@/components/wishlist/gift-card"
import { sampleCouple, sampleWishlist } from "@/content/sample-wishlist"

export function SampleWishlist() {
  return (
    <Section tone="champagne" aria-labelledby="sample-wishlist-heading">
      <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
        <div className="flex max-w-2xl flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="eyebrow text-primary">An example wishlist</p>
            <Badge variant="sample">Sample content — not a real couple</Badge>
          </div>
          <h2 id="sample-wishlist-heading" className="text-4xl leading-[1.1] sm:text-5xl">
            {sampleCouple.names}&rsquo;s{" "}
            <em className="font-editorial font-medium text-rosewood italic">wishlist</em>
          </h2>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-muted-foreground">
            <span className="inline-flex items-center gap-2">
              <CalendarHeartIcon className="size-4 text-rosewood-deep" aria-hidden="true" />
              {sampleCouple.date}
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPinIcon className="size-4 text-rosewood-deep" aria-hidden="true" />
              {sampleCouple.city}
            </span>
          </p>
          <p className="text-lg leading-relaxed text-muted-foreground">
            This is how a wedding page brings dreams and gifts together. Progress figures here are
            illustrative.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/register">
            Start your own
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <ul className="mt-14 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {sampleWishlist.map((item) => (
          <li key={item.id} className="reveal">
            {item.type === "cash" ? (
              <DreamCard
                isSample
                title={item.title}
                category={item.category}
                description={item.description}
                image={item.image}
                target={item.target}
                raised={item.raised}
                contributors={item.contributors}
              />
            ) : (
              <GiftCard
                isSample
                title={item.title}
                category={item.category}
                description={item.description}
                image={item.image}
                price={item.price}
                status={item.status}
              />
            )}
          </li>
        ))}
        <li className="reveal">
          <div className="flex h-full min-h-80 flex-col items-center justify-center gap-5 rounded-2xl border border-dashed border-espresso/25 bg-warm-white/60 p-8 text-center">
            <p className="font-editorial text-3xl leading-snug text-espresso italic">
              Your dream goes here
            </p>
            <p className="max-w-xs text-muted-foreground">
              A trip, a home, a cause you care about — add as many as you like.
            </p>
            <Button asChild variant="outline">
              <Link href="/inspiration">Find inspiration</Link>
            </Button>
          </div>
        </li>
      </ul>
    </Section>
  )
}
