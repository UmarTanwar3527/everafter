import type { Metadata } from "next"
import Link from "next/link"
import { FlagIcon, LifeBuoyIcon, MailIcon } from "lucide-react"

import { Section } from "@/components/layout/section"
import { PageIntro } from "@/components/marketing/page-intro"
import { Button } from "@/components/ui/button"
import { siteConfig } from "@/config/site"

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Get help with EverAfter, ask a question about your wedding wishlist, or report a concern about a wedding page.",
  alternates: { canonical: "/contact" },
}

export default function ContactPage() {
  const email = siteConfig.supportEmail

  return (
    <>
      <PageIntro
        eyebrow="Contact"
        title="We'd love to hear from you"
        description="Whether you're planning your wishlist or giving a gift, we're here to help."
      />

      <Section>
        <ul className="grid gap-6 md:grid-cols-3">
          <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-8 shadow-soft">
            <MailIcon className="size-6 text-rosewood-deep" aria-hidden="true" />
            <h2 className="text-2xl">Email us</h2>
            {email ? (
              <>
                <p className="leading-relaxed text-muted-foreground">
                  For questions about your account, a wishlist or a gift, write to us and
                  we&rsquo;ll get back to you.
                </p>
                <Button asChild variant="outline" className="mt-auto w-fit">
                  <a href={`mailto:${email}`}>{email}</a>
                </Button>
              </>
            ) : (
              <p className="leading-relaxed text-muted-foreground">
                Our support inbox opens with our public launch. Until then, our FAQ covers the most
                common questions.
              </p>
            )}
          </li>

          <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-8 shadow-soft">
            <LifeBuoyIcon className="size-6 text-rosewood-deep" aria-hidden="true" />
            <h2 className="text-2xl">Help &amp; answers</h2>
            <p className="leading-relaxed text-muted-foreground">
              How group gifting works, what guests see, how reservations work and how payments are
              protected.
            </p>
            <Button asChild variant="outline" className="mt-auto w-fit">
              <Link href="/faq">Read the FAQ</Link>
            </Button>
          </li>

          <li className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-8 shadow-soft">
            <FlagIcon className="size-6 text-rosewood-deep" aria-hidden="true" />
            <h2 className="text-2xl">Report a concern</h2>
            <p className="leading-relaxed text-muted-foreground">
              Every published wedding page will include a &ldquo;Report this page&rdquo; option so
              concerns about misuse or fraud reach our team directly and are reviewed promptly.
            </p>
          </li>
        </ul>
      </Section>
    </>
  )
}
