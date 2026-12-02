import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { Section, SectionHeader } from "@/components/layout/section"
import { Button } from "@/components/ui/button"

export const howItWorksSteps = [
  {
    title: "Create your wedding wishlist",
    description:
      "Tell your story, add your wedding details and fill your wishlist with the dreams, experiences and gifts you would truly love.",
  },
  {
    title: "Share it with your loved ones",
    description:
      "Send one beautiful link on WhatsApp or with your invitations. Guests open it on their phones — no app, no account.",
  },
  {
    title: "Let everyone make your dreams come true",
    description:
      "Family and friends contribute any amount towards a dream or reserve a gift. You watch every blessing add up.",
  },
] as const

export function HowItWorks() {
  return (
    <Section tone="warm" aria-labelledby="how-it-works-heading">
      <SectionHeader
        id="how-it-works-heading"
        eyebrow="How it works"
        title="Three steps to a wishlist they'll love giving to"
        description="Designed for couples who want meaningful gifts — and guests who want to give them easily."
      />

      <ol className="mt-16 grid gap-12 md:grid-cols-3 md:gap-8 lg:gap-14">
        {howItWorksSteps.map((step, index) => (
          <li key={step.title} className="flex reveal flex-col gap-4 border-t border-border pt-8">
            <span
              aria-hidden="true"
              className="font-editorial text-6xl leading-none font-medium text-rosewood italic"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="text-2xl leading-snug">{step.title}</h3>
            <p className="leading-relaxed text-muted-foreground">{step.description}</p>
          </li>
        ))}
      </ol>

      <div className="mt-14 flex justify-center">
        <Button asChild variant="outline">
          <Link href="/how-it-works">
            Explore the full journey
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </Section>
  )
}
