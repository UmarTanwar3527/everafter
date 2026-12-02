"use client"

import { useState } from "react"
import { usePathname } from "next/navigation"
import {
  ClipboardListIcon,
  FlagIcon,
  GiftIcon,
  HandCoinsIcon,
  HeartIcon,
  LayoutDashboardIcon,
  MenuIcon,
  ReceiptIcon,
  TagsIcon,
  UsersIcon,
} from "lucide-react"

import { Wordmark } from "@/components/brand/wordmark"
import { NavLinkList, type SideNavItem } from "@/components/dashboard/dashboard-nav"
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

const adminNav: SideNavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboardIcon },
  { label: "Users", href: "/admin/users", icon: UsersIcon, nested: true },
  { label: "Weddings", href: "/admin/weddings", icon: HeartIcon, nested: true },
  { label: "Payments", href: "/admin/payments", icon: ReceiptIcon, nested: true },
  { label: "Contributions", href: "/admin/contributions", icon: HandCoinsIcon },
  { label: "Gifts", href: "/admin/gifts", icon: GiftIcon },
  { label: "Reports", href: "/admin/reports", icon: FlagIcon },
  { label: "Categories", href: "/admin/categories", icon: TagsIcon },
  { label: "Audit log", href: "/admin/activity", icon: ClipboardListIcon },
]

export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  return <NavLinkList items={adminNav} pathname={usePathname()} onNavigate={onNavigate} />
}

export function AdminNavFallback() {
  return <NavLinkList items={adminNav} pathname={null} />
}

export function AdminMobileNav({ account }: { account: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open admin menu">
          <MenuIcon className="size-6" aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-full max-w-xs">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="sr-only">Admin menu</SheetTitle>
          <Wordmark onClick={() => setOpen(false)} />
          <SheetDescription className="sr-only">Platform administration</SheetDescription>
        </SheetHeader>
        <nav aria-label="Admin" className="overflow-y-auto px-3">
          <AdminNav onNavigate={() => setOpen(false)} />
        </nav>
        <SheetFooter className="border-t border-border">{account}</SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
