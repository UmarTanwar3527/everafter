"use client"

import type { Route } from "next"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "cn"
import {
  BellIcon,
  GiftIcon,
  HandCoinsIcon,
  HeartIcon,
  LayoutDashboardIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react"

interface DashboardNavItem {
  label: string
  href: Route
  icon: LucideIcon
  /** Match nested routes too (e.g. /dashboard/wishlist/new). */
  nested?: boolean
}

export const dashboardNav: DashboardNavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboardIcon },
  { label: "Notifications", href: "/dashboard/notifications", icon: BellIcon },
  { label: "Wedding page", href: "/dashboard/wedding", icon: HeartIcon, nested: true },
  { label: "Wishlist", href: "/dashboard/wishlist", icon: SparklesIcon, nested: true },
  { label: "Contributions", href: "/dashboard/contributions", icon: HandCoinsIcon },
  { label: "Gifts", href: "/dashboard/gifts", icon: GiftIcon },
  { label: "Privacy", href: "/dashboard/settings/privacy", icon: ShieldCheckIcon },
  { label: "People", href: "/dashboard/people", icon: UsersIcon },
  { label: "Settings", href: "/dashboard/settings", icon: SettingsIcon },
]

export function isActive(pathname: string, item: Pick<DashboardNavItem, "href" | "nested">) {
  return pathname === item.href || (item.nested === true && pathname.startsWith(`${item.href}/`))
}

/** Dashboard section links with `aria-current` for the active page. */
export function DashboardNav({ onNavigate }: { onNavigate?: () => void }) {
  return <DashboardNavLinks pathname={usePathname()} onNavigate={onNavigate} />
}

/**
 * The links themselves. With `pathname={null}` nothing is highlighted: used as the static-shell
 * fallback while the current URL streams in (dynamic routes such as /dashboard/wishlist/[id]/edit).
 */
export function DashboardNavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string | null
  onNavigate?: () => void
}) {
  return <NavLinkList items={dashboardNav} pathname={pathname} onNavigate={onNavigate} />
}

export interface SideNavItem {
  label: string
  href: Route
  icon: LucideIcon
  nested?: boolean
}

/** Sidebar links with `aria-current` for the active page (dashboard and admin). */
export function NavLinkList({
  items,
  pathname,
  onNavigate,
}: {
  items: readonly SideNavItem[]
  pathname: string | null
  onNavigate?: () => void
}) {
  return (
    <ul className="grid gap-1">
      {items.map((item) => {
        const active = pathname !== null && isActive(pathname, item)
        const Icon = item.icon
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-espresso/80 transition-colors hover:bg-sidebar-accent hover:text-espresso focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                active && "bg-sidebar-accent text-espresso"
              )}
            >
              <Icon
                className={cn("size-[18px]", active ? "text-primary" : "text-muted-foreground")}
                aria-hidden="true"
              />
              {item.label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
