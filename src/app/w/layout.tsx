import Link from "next/link"

import { Wordmark } from "@/components/brand/wordmark"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"

/** Guest-facing wedding pages: a quiet frame so the couple's page is the focus. */
export default function WeddingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <header className="absolute inset-x-0 top-0 z-20">
        <Container className="flex h-16 items-center justify-between">
          <Wordmark tone="light" />
          <Button asChild variant="outline-light" size="sm">
            <Link href="/register">Create your own</Link>
          </Button>
        </Container>
      </header>
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-border bg-background py-8">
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
