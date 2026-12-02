import type { Metadata } from "next"

import { LegalDocument, type LegalSection } from "@/components/marketing/legal-document"

export const metadata: Metadata = {
  title: "Privacy Policy (Draft)",
  description:
    "How EverAfter is designed to collect, use and protect personal information. Draft pending legal review.",
  alternates: { canonical: "/privacy" },
}

const sections: LegalSection[] = [
  {
    id: "who-we-are",
    title: "Who this policy covers",
    paragraphs: [
      "This policy explains how EverAfter handles personal information of couples who create wedding pages, guests who contribute to or reserve gifts, and visitors to our website.",
      "The legal entity responsible for your data, its registered address and a grievance officer contact will be named here before launch.",
    ],
  },
  {
    id: "information",
    title: "Information we collect",
    paragraphs: ["We aim to collect only what is needed to run the service:"],
    list: [
      "Couples: name, email address, password (stored securely by our authentication provider), optional phone number, wedding details, photographs and wishlist content you choose to publish.",
      "Guests: name, email address, contribution amount, optional personal message and your anonymity preference.",
      "Payments: payment status and references from our payment partner. Card, UPI and bank details are entered on the payment partner's secure checkout and are never stored by EverAfter.",
      "Technical data: basic device and usage information needed to keep the service secure and reliable.",
    ],
  },
  {
    id: "use",
    title: "How we use information",
    paragraphs: [
      "To provide wedding pages and wishlists, process and confirm contributions, manage gift reservations, send service emails (such as receipts and reservation links), prevent fraud and abuse, and meet legal obligations.",
      "We do not sell personal information. Product analytics are designed to exclude email addresses, guest messages and payment details.",
    ],
  },
  {
    id: "visibility",
    title: "What other people can see",
    paragraphs: [
      "A wedding page is visible only after the couple publishes it. Couples choose whether guest names, contribution amounts and messages appear on their public page, and whether anonymous contributions are allowed.",
      "Guest email addresses are never shown publicly. Couples can see contributor details needed to thank their guests, subject to the guest's anonymity choice where applicable.",
    ],
  },
  {
    id: "sharing",
    title: "Service providers",
    paragraphs: [
      "We use trusted providers to run EverAfter — for example hosting, database and authentication, email delivery, payment processing, analytics and error monitoring. They process data only on our instructions. The final list of providers and their locations will be published here before launch.",
    ],
  },
  {
    id: "retention",
    title: "Retention",
    paragraphs: [
      "We keep information for as long as needed to provide the service. Financial records are retained for the periods required by law, even if an account is closed. Other data can be deleted on request where the law allows.",
    ],
  },
  {
    id: "rights",
    title: "Your rights",
    paragraphs: [
      "Subject to applicable law, including India's Digital Personal Data Protection Act, 2023, you may request access to, correction of, or erasure of your personal data, withdraw consent, and raise a grievance. The process for making these requests will be published here before launch.",
    ],
  },
  {
    id: "security",
    title: "Security",
    paragraphs: [
      "Access to data is restricted by role and enforced in the database itself. Payments are verified on our servers before any contribution is counted. No system is perfectly secure, and we will notify affected users and authorities of personal data breaches as required by law.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    paragraphs: [
      "When this policy changes, we will update this page and, for significant changes, notify account holders.",
    ],
  },
]

export default function PrivacyPage() {
  return (
    <LegalDocument
      title="Privacy Policy"
      description="How EverAfter is designed to collect, use and protect your personal information."
      sections={sections}
    />
  )
}
