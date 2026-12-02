import type { Metadata } from "next"
import Link from "next/link"

import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { StatusMessage } from "@/components/layout/status-message"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
}

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="flex-1">
        <StatusMessage
          eyebrow="404"
          title="We couldn't find that page"
          description="The link may be mistyped, or the wedding page may not be published yet. If a couple shared this link with you, ask them to check it."
        >
          <Button asChild>
            <Link href="/">Back to home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/faq">Visit the FAQ</Link>
          </Button>
        </StatusMessage>
      </main>
      <SiteFooter />
    </>
  )
}
