"use client"

import { useState } from "react"
import { MenuIcon } from "lucide-react"

import { Wordmark } from "@/components/brand/wordmark"
import { DashboardNav } from "@/components/dashboard/dashboard-nav"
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

/** Below the `lg` breakpoint the sidebar becomes a slide-in sheet. */
export function DashboardMobileNav({ account }: { account: React.ReactNode }) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open dashboard menu">
          <MenuIcon className="size-6" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-full max-w-xs">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="sr-only">Dashboard menu</SheetTitle>
          <Wordmark onClick={() => setOpen(false)} />
          <SheetDescription className="sr-only">
            Manage your wedding page and wishlist
          </SheetDescription>
        </SheetHeader>
        <nav aria-label="Dashboard" className="px-3">
          <DashboardNav onNavigate={() => setOpen(false)} />
        </nav>
        <SheetFooter className="border-t border-border">{account}</SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
