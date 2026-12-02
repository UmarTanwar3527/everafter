import type { Metadata } from "next"
import Link from "next/link"
import { LockIcon } from "lucide-react"

import { Wordmark } from "@/components/brand/wordmark"
import { Container } from "@/components/layout/container"

export const metadata: Metadata = {
  // Guest flows are personal and transactional: never indexed.
  robots: { index: false, follow: false },
}

/** Contribution, checkout and reservation pages: a calm, focused frame without site navigation. */
export default function GuestFlowLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <header className="border-b border-border bg-warm-white/80 backdrop-blur-md">
        <Container className="flex h-16 items-center justify-between">
          <Wordmark />
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <LockIcon className="size-3.5" aria-hidden="true" />
            Secure &amp; private
          </p>
        </Container>
      </header>
      <main id="main-content" className="flex-1 py-10 sm:py-16">
        {children}
      </main>
      <footer className="border-t border-border py-8">
        <Container className="flex flex-col items-center justify-between gap-4 text-sm text-muted-foreground sm:flex-row">
          <p>
            Made with{" "}
            <Link href="/" className="font-heading text-base text-foreground hover:text-primary">
              EverAfter
            </Link>
          </p>
          <nav aria-label="Legal" className="flex gap-6">
            <Link href="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-foreground">
              Terms
            </Link>
          </nav>
        </Container>
      </footer>
    </div>
  )
}
