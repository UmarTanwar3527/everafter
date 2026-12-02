import type { Metadata } from "next"
import {
  EyeOffIcon,
  HeartHandshakeIcon,
  LinkIcon,
  LockKeyholeIcon,
  MessageCircleHeartIcon,
  SearchXIcon,
} from "lucide-react"

import { Section, SectionHeader } from "@/components/layout/section"
import { CtaBand } from "@/components/marketing/cta-band"
import { PageIntro } from "@/components/marketing/page-intro"
import { siteImages } from "@/config/images"

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "Create a wedding wishlist of dreams and gifts, share one link, and let guests contribute any amount or reserve a gift — no guest sign-up needed.",
  alternates: { canonical: "/how-it-works" },
}

const coupleSteps = [
  { title: "Create your account", description: "Sign up with your email in under a minute." },
  { title: "Tell us about you two", description: "Add both your names and a photograph you love." },
  {
    title: "Add your wedding details",
    description: "Date, city, venue and the story of how you met.",
  },
  {
    title: "Make the page yours",
    description: "Choose a cover photo, a page title and a welcome message.",
  },
  {
    title: "Add your first dream",
    description: "A honeymoon, a home, a coffee machine — set a target or a price.",
  },
  {
    title: "Preview",
    description: "See exactly what your guests will see before anyone else does.",
  },
  {
    title: "Publish and share",
    description: "Get your own link, like everafter/w/rahul-priya, and send it on WhatsApp.",
  },
]

const guestSteps = [
  { title: "Open the link", description: "On any phone or computer. No app, no account." },
  {
    title: "Choose a dream or gift",
    description: "Browse the couple's wishlist and pick what speaks to you.",
  },
  { title: "Pick an amount", description: "Tap a suggested amount like ₹1,001 or enter your own." },
  {
    title: "Add a blessing",
    description: "Write a personal message, or give anonymously if the couple allows it.",
  },
  {
    title: "Review and pay securely",
    description:
      "Check every detail — including any fees — before paying through our payment partner.",
  },
  {
    title: "Celebrate",
    description: "Your gift becomes part of their story the moment it is confirmed.",
  },
]

const privacyControls = [
  {
    icon: EyeOffIcon,
    title: "Contributor names",
    description: "Show who gave, or keep it between you.",
  },
  {
    icon: LockKeyholeIcon,
    title: "Contribution amounts",
    description: "Hide amounts so every gift feels equal.",
  },
  {
    icon: MessageCircleHeartIcon,
    title: "Guest messages",
    description: "Keep blessings private or share them on the page.",
  },
  {
    icon: HeartHandshakeIcon,
    title: "Anonymous gifts",
    description: "Let guests give without their name appearing.",
  },
  {
    icon: SearchXIcon,
    title: "Search engines",
    description: "Your page stays out of search results unless you opt in.",
  },
  {
    icon: LinkIcon,
    title: "Draft until published",
    description: "Nobody can see your page until you publish it.",
  },
]

function Steps({ steps }: { steps: { title: string; description: string }[] }) {
  return (
    <ol className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} className="flex reveal gap-5">
          <span
            aria-hidden="true"
            className="font-editorial text-4xl leading-none font-medium text-rosewood italic"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="grid gap-1.5">
            <h3 className="font-sans text-lg font-semibold tracking-normal">{step.title}</h3>
            <p className="leading-relaxed text-muted-foreground">{step.description}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function HowItWorksPage() {
  return (
    <>
      <PageIntro
        eyebrow="How it works"
        title="Simple for guests. Meaningful for you."
        description="EverAfter brings your dreams, your gifts and the people you love onto one beautiful page. Here's the whole journey — for couples and for guests."
        image={siteImages.ringsBouquet}
      />

      <Section aria-labelledby="couples-heading">
        <SectionHeader
          id="couples-heading"
          align="left"
          eyebrow="For couples"
          title="From first idea to shareable link"
          description="Onboarding saves as you go, so you can stop and pick up again whenever you like."
        />
        <div className="mt-14">
          <Steps steps={coupleSteps} />
        </div>
      </Section>

      <Section tone="warm" aria-labelledby="guests-heading">
        <SectionHeader
          id="guests-heading"
          align="left"
          eyebrow="For guests"
          title="Giving that takes a minute — and means a lot"
          description="Guests never need to register. A contribution only counts towards a dream once the payment is verified."
        />
        <div className="mt-14">
          <Steps steps={guestSteps} />
        </div>
      </Section>

      <Section aria-labelledby="gifts-heading">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-20">
          <SectionHeader
            id="gifts-heading"
            align="left"
            eyebrow="Physical gifts"
            title="Reserve, buy, mark as purchased"
            description="For gifts you'd rather unwrap. Guests reserve the item so nobody duplicates it, buy it from the retailer, then confirm with their private reservation link."
          />
          <ul className="grid gap-4 self-center">
            {[
              "Reservations hold a gift for a limited time, then release it automatically if it isn't bought.",
              "Only the guest with the private reservation link — and the couple — can change a reservation.",
              "Purchases are made on the retailer's website. EverAfter never takes payment for physical gifts.",
              "Purchases confirmed by guests are shown as guest-confirmed, because we can't verify the store order.",
            ].map((point) => (
              <li
                key={point}
                className="rounded-xl border border-border bg-warm-white p-5 leading-relaxed text-muted-foreground"
              >
                {point}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section tone="champagne" aria-labelledby="privacy-heading">
        <SectionHeader
          id="privacy-heading"
          eyebrow="Your page, your rules"
          title="Privacy controls built in"
          description="Weddings are personal. Decide exactly what your guests can see."
        />
        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {privacyControls.map(({ icon: Icon, title, description }) => (
            <li key={title} className="flex reveal gap-4 rounded-2xl bg-warm-white p-6 shadow-soft">
              <Icon className="mt-0.5 size-5 shrink-0 text-rosewood-deep" aria-hidden="true" />
              <div className="grid gap-1">
                <h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <CtaBand />
    </>
  )
}
