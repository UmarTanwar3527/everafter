"use client"

import { useState } from "react"
import Link from "next/link"
import { MenuIcon } from "lucide-react"

import { Wordmark } from "@/components/brand/wordmark"
import { NavLinks } from "@/components/layout/nav-links"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { authNav, mainNav, siteConfig } from "@/config/site"

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu" className="lg:hidden">
          <MenuIcon className="size-6" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-sm">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Wordmark onClick={close} />
          <SheetDescription className="font-editorial text-lg italic">
            {siteConfig.tagline}
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="Mobile" className="px-6">
          <NavLinks
            items={mainNav}
            onNavigate={close}
            className="flex flex-col"
            linkClassName="flex border-b border-border py-4 font-heading text-2xl text-espresso"
          />
        </nav>

        <SheetFooter>
          <Button asChild size="lg">
            <Link href={authNav.register.href} onClick={close}>
              {authNav.register.label}
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={authNav.login.href} onClick={close}>
              {authNav.login.label}
            </Link>
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
