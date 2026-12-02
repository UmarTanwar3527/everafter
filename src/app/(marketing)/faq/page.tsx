import type { Metadata } from "next"
import Link from "next/link"

import { Container } from "@/components/layout/container"
import { Section } from "@/components/layout/section"
import { PageIntro } from "@/components/marketing/page-intro"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { faqGroups } from "@/content/faq"

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers for couples and guests about EverAfter wedding wishlists, group gifting, privacy and payments.",
  alternates: { canonical: "/faq" },
}

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqGroups.flatMap((group) =>
    group.items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    }))
  ),
}

export default function FaqPage() {
  return (
    <>
      <script
        type="application/ld+json"
        // Static, developer-authored content only — escaped to prevent breaking out of the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
      />
      <PageIntro
        eyebrow="FAQ"
        title="Questions, answered"
        description="Everything couples and guests usually ask about EverAfter. Can't find what you need? Visit our contact page."
      />

      <Section>
        <Container size="narrow" className="grid gap-16 px-0 sm:px-0 lg:px-0">
          {faqGroups.map((group) => (
            <div key={group.title} className="grid gap-4">
              <h2 className="text-3xl">{group.title}</h2>
              <Accordion type="single" collapsible className="border-t border-border">
                {group.items.map((item) => (
                  <AccordionItem key={item.question} value={item.question}>
                    <AccordionTrigger>{item.question}</AccordionTrigger>
                    <AccordionContent>
                      <p>{item.answer}</p>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          ))}

          <p className="text-muted-foreground">
            Still curious?{" "}
            <Link
              href="/contact"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Get in touch
            </Link>
            .
          </p>
        </Container>
      </Section>
    </>
  )
}
