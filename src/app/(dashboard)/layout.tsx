import type { Metadata } from "next"
import { Suspense } from "react"

import { Wordmark } from "@/components/brand/wordmark"
import {
  DashboardAccount,
  DashboardAccountSkeleton,
} from "@/components/dashboard/dashboard-account"
import { DashboardMobileNav } from "@/components/dashboard/dashboard-mobile-nav"
import { DashboardNav, DashboardNavLinks } from "@/components/dashboard/dashboard-nav"

export const metadata: Metadata = {
  title: { template: "%s · Dashboard · EverAfter", default: "Dashboard · EverAfter" },
  robots: { index: false, follow: false },
}

/**
 * Couple dashboard chrome: sidebar on desktop, sheet menu on mobile. The chrome itself is static;
 * the account panel reads the session and streams in. Each page authorises itself (requireWedding).
 */
export default function DashboardLayout({ children }: LayoutProps<"/">) {
  const account = (
    <Suspense fallback={<DashboardAccountSkeleton />}>
      <DashboardAccount />
    </Suspense>
  )

  return (
    <div className="flex min-h-dvh flex-1 bg-background">
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="px-7 pt-7 pb-8">
          <Wordmark />
        </div>
        <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-4">
          <Suspense fallback={<DashboardNavLinks pathname={null} />}>
            <DashboardNav />
          </Suspense>
        </nav>
        <div className="border-t border-sidebar-border p-5">{account}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/90 px-5 backdrop-blur-md lg:hidden">
          <Wordmark />
          <DashboardMobileNav account={account} />
        </header>
        <main id="main-content" className="flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
