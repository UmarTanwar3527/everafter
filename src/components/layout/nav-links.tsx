"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "cn"

import type { NavItem } from "@/config/site"

/** Primary navigation links with `aria-current` for the active page. */
export function NavLinks({
  items,
  className,
  linkClassName,
  onNavigate,
}: {
  items: NavItem[]
  className?: string
  linkClassName?: string
  /** Called when a link is activated (used to close the mobile menu). */
  onNavigate?: () => void
}) {
  const pathname = usePathname()

  return (
    <ul className={className}>
      {items.map((item) => {
        const active = pathname === item.href
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-md text-sm font-medium text-espresso/80 transition-colors hover:text-espresso aria-[current=page]:text-primary",
                linkClassName
              )}
            >
              {item.label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
