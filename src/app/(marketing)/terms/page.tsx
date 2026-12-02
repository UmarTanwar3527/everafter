import type { Metadata } from "next"

import { LegalDocument, type LegalSection } from "@/components/marketing/legal-document"

export const metadata: Metadata = {
  title: "Terms & Conditions (Draft)",
  description: "The intended terms for using EverAfter. Draft pending legal review.",
  alternates: { canonical: "/terms" },
}

const sections: LegalSection[] = [
  {
    id: "service",
    title: "The service",
    paragraphs: [
      "EverAfter lets couples publish a wedding page with a wishlist of cash dreams and physical gifts, and lets guests contribute towards dreams or reserve gifts.",
      "The legal entity providing the service and its contact details will be named here before launch.",
    ],
  },
  {
    id: "accounts",
    title: "Couple accounts",
    paragraphs: [
      "Couples must provide accurate information, keep their login details secure and be responsible for activity on their account. Receiving contributions will require identity and bank verification through our payment partner.",
    ],
  },
  {
    id: "contributions",
    title: "Contributions",
    paragraphs: [
      "Contributions are gifts from guests to the couple, collected through a regulated payment partner. A contribution counts towards a dream only after the payment is verified.",
      "How and when funds reach couples, any applicable fees, and the refund and chargeback process will be set out here before contributions open. Any fee will be shown to guests before they pay.",
    ],
  },
  {
    id: "physical-gifts",
    title: "Physical gifts and external stores",
    paragraphs: [
      "Physical gifts are purchased directly from third-party retailers. EverAfter does not sell, ship or guarantee those products and is not a party to the purchase.",
      "Reservations hold a gift for a limited time. Purchases confirmed by guests are recorded as guest-confirmed and are not verified by EverAfter.",
    ],
  },
  {
    id: "content",
    title: "Your content",
    paragraphs: [
      "Couples keep ownership of the photographs and text they upload and give EverAfter permission to display them on their wedding page. Content must be lawful and must not infringe others' rights.",
    ],
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    paragraphs: ["You must not use EverAfter to:"],
    list: [
      "raise money for anything other than a genuine wedding wishlist;",
      "impersonate another person or create a page for someone without their consent;",
      "upload unlawful, hateful or misleading content;",
      "attempt to interfere with the security or operation of the service.",
    ],
  },
  {
    id: "suspension",
    title: "Suspension",
    paragraphs: [
      "We may suspend pages or accounts that break these terms or that we reasonably believe are fraudulent, and we will cooperate with our payment partner and authorities where required.",
    ],
  },
  {
    id: "liability",
    title: "Liability",
    paragraphs: [
      "Limitations of liability, governing law and dispute resolution will be set out here after legal review.",
    ],
  },
]

export default function TermsPage() {
  return (
    <LegalDocument
      title="Terms & Conditions"
      description="The intended terms for couples and guests using EverAfter."
      sections={sections}
    />
  )
}
