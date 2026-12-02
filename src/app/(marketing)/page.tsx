import { DreamCategories } from "@/components/marketing/home/dream-categories"
import { EmotionalCta } from "@/components/marketing/home/emotional-cta"
import { GroupGifting } from "@/components/marketing/home/group-gifting"
import { Hero } from "@/components/marketing/home/hero"
import { HowItWorks } from "@/components/marketing/home/how-it-works"
import { PhysicalGifts } from "@/components/marketing/home/physical-gifts"
import { SampleWishlist } from "@/components/marketing/home/sample-wishlist"

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <DreamCategories />
      <GroupGifting />
      <PhysicalGifts />
      <SampleWishlist />
      <EmotionalCta />
    </>
  )
}
