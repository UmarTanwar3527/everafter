import Link from "next/link"

import { Wordmark } from "@/components/brand/wordmark"
import { Container } from "@/components/layout/container"
import { MobileNav } from "@/components/layout/mobile-nav"
import { NavLinks } from "@/components/layout/nav-links"
import { Button } from "@/components/ui/button"
import { authNav, mainNav } from "@/config/site"

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md supports-backdrop-filter:bg-background/75">
      <Container className="flex h-18 items-center justify-between gap-6">
        <Wordmark />

        <nav aria-label="Main" className="hidden lg:block">
          <NavLinks items={mainNav} className="flex items-center gap-10" />
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm" className="hidden lg:inline-flex">
            <Link href={authNav.login.href}>{authNav.login.label}</Link>
          </Button>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href={authNav.register.href}>{authNav.register.label}</Link>
          </Button>
          <MobileNav />
        </div>
      </Container>
    </header>
  )
}
