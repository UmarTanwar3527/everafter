import Image from "next/image"
import { UsersIcon } from "lucide-react"

import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { FundingProgress } from "@/components/wishlist/funding-progress"
import { siteImages } from "@/config/images"
import { groupGiftingExample } from "@/content/sample-wishlist"
import { formatINR } from "@/lib/money"

const initials = ["AM", "RK", "SN", "PV", "DG", "MJ", "TS"]

export function GroupGifting() {
  return (
    <section aria-labelledby="group-gifting-heading" className="relative isolate overflow-hidden">
      <Image
        src={siteImages.mandapCelebration.src}
        alt=""
        fill
        placeholder="blur"
        sizes="100vw"
        quality={60}
        className="-z-20 object-cover"
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-espresso-deep/80" />

      <Container className="grid items-center gap-14 py-24 sm:py-28 lg:grid-cols-2 lg:gap-20 lg:py-36">
        <div className="flex reveal flex-col gap-6">
          <p className="eyebrow text-champagne">Group gifting</p>
          <h2
            id="group-gifting-heading"
            className="text-4xl leading-[1.1] text-warm-white sm:text-5xl"
          >
            One big dream.{" "}
            <em className="font-editorial font-medium text-champagne italic">Many loving hands.</em>
          </h2>
          <p className="text-lg leading-relaxed text-warm-white/85">
            Some dreams are too big for one gift — a honeymoon, a first home, a first car. On
            EverAfter, every guest gives what feels right, and together their blessings fund
            something truly life-changing.
          </p>
          <ul className="grid gap-3 text-warm-white/85">
            <li>• Contributions of any size, from a token of love to a grand gesture</li>
            <li>• Progress the whole family can see, if the couple chooses to share it</li>
            <li>• Only verified payments count towards a dream</li>
          </ul>
        </div>

        <div className="reveal rounded-3xl border border-warm-white/15 bg-warm-white/10 p-6 backdrop-blur-md sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold tracking-[0.18em] text-champagne uppercase">
              Illustrative example
            </p>
            <Badge variant="sample">Sample</Badge>
          </div>
          <p className="mt-5 font-heading text-3xl text-warm-white">{groupGiftingExample.title}</p>
          <p className="mt-2 text-warm-white/80">
            A {formatINR(groupGiftingExample.target)} honeymoon, funded by{" "}
            {groupGiftingExample.contributors} friends and relatives.
          </p>

          <div className="mt-8 flex items-center gap-4">
            <div className="flex -space-x-3" aria-hidden="true">
              {initials.map((value, index) => (
                <span
                  key={value}
                  className="flex size-11 items-center justify-center rounded-full border-2 border-espresso-deep bg-champagne text-xs font-semibold text-espresso"
                  style={{ zIndex: initials.length - index }}
                >
                  {value}
                </span>
              ))}
            </div>
            <p className="flex items-center gap-2 text-sm text-warm-white/85">
              <UsersIcon className="size-4" aria-hidden="true" />+
              {groupGiftingExample.contributors - initials.length} more
            </p>
          </div>

          <FundingProgress
            tone="light"
            className="mt-8"
            raised={groupGiftingExample.target}
            target={groupGiftingExample.target}
            contributors={groupGiftingExample.contributors}
          />

          <div className="mt-8 border-t border-warm-white/15 pt-6">
            <p className="text-sm text-warm-white/75">Gifts of every size, side by side:</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {groupGiftingExample.sampleAmounts.map((amount) => (
                <li
                  key={amount}
                  className="rounded-full border border-warm-white/25 px-3.5 py-1.5 text-sm font-medium text-warm-white"
                >
                  {formatINR(amount)}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  )
}
