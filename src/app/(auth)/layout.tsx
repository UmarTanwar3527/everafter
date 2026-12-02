import Image from "next/image"
import type { Metadata } from "next"

import { Wordmark } from "@/components/brand/wordmark"
import { siteImages } from "@/config/images"
import { siteConfig } from "@/config/site"

export const metadata: Metadata = {
  robots: { index: false, follow: true },
}

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[1fr_1.05fr]">
      <aside className="relative hidden overflow-hidden lg:block">
        <Image
          src={siteImages.ringsBouquet.src}
          alt=""
          fill
          preload
          placeholder="blur"
          sizes="50vw"
          className="object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-espresso-deep/80 via-espresso-deep/10 to-transparent"
        />
        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-12 xl:p-16">
          <p className="max-w-md font-editorial text-4xl leading-tight text-warm-white italic">
            {siteConfig.tagline}
          </p>
          <p className="text-warm-white/80">{siteConfig.supportingTagline}</p>
        </div>
      </aside>

      <main id="main-content" className="flex flex-col px-5 py-8 sm:px-10 lg:px-16 xl:px-24">
        <Wordmark />
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          {children}
        </div>
      </main>
    </div>
  )
}
