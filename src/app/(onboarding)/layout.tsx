import type { Metadata } from "next"
import Link from "next/link"
import { LogOutIcon } from "lucide-react"

import { Wordmark } from "@/components/brand/wordmark"
import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"
import { signOutAction } from "@/features/auth/actions"

export const metadata: Metadata = {
  title: { template: "%s · Set up your page · EverAfter", default: "Set up your page · EverAfter" },
  robots: { index: false, follow: false },
}

/** Focused, distraction-free layout for the 7-step onboarding. Progress is saved after every step. */
export default function OnboardingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <header className="border-b border-border">
        <Container className="flex h-16 items-center justify-between gap-4">
          <Wordmark />
          <div className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard">Save and exit</Link>
            </Button>
            <form action={signOutAction}>
              <Button type="submit" variant="ghost" size="sm">
                <LogOutIcon aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
                <span className="sr-only sm:hidden">Sign out</span>
              </Button>
            </form>
          </div>
        </Container>
      </header>
      <main id="main-content" className="flex-1 py-10 sm:py-14">
        <Container size="narrow">{children}</Container>
      </main>
    </div>
  )
}
