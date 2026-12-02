import Image from "next/image"
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { siteImages } from "@/config/images"

export function EmotionalCta() {
  return (
    <section aria-labelledby="cta-heading" className="bg-background px-3 pb-3 sm:px-5 sm:pb-5">
      <div className="relative isolate overflow-hidden rounded-[2rem]">
        <Image
          src={siteImages.holdingHands.src}
          alt=""
          fill
          placeholder="blur"
          sizes="100vw"
          quality={60}
          className="-z-20 object-cover object-[60%_50%]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-espresso-deep/90 via-espresso-deep/70 to-espresso-deep/30"
        />
        <Container className="flex min-h-[32rem] flex-col justify-center gap-8 py-20 sm:min-h-[36rem]">
          <h2
            id="cta-heading"
            className="max-w-3xl reveal text-4xl leading-[1.12] text-warm-white sm:text-5xl lg:text-6xl"
          >
            Your wedding is the beginning of a beautiful story.{" "}
            <em className="font-editorial font-medium text-champagne italic">
              Let your loved ones be part of it.
            </em>
          </h2>
          <div>
            <Button asChild size="lg" variant="light">
              <Link href="/register">
                Create Your Wishlist
                <ArrowRightIcon aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </Container>
      </div>
    </section>
  )
}
