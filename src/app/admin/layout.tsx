import type { Metadata } from "next"
import { Suspense } from "react"

import { AdminAccount, AdminAccountSkeleton } from "@/components/admin/admin-account"
import { AdminMobileNav, AdminNav, AdminNavFallback } from "@/components/admin/admin-nav"
import { Wordmark } from "@/components/brand/wordmark"
import { Badge } from "@/components/ui/badge"

export const metadata: Metadata = {
  title: { template: "%s · Admin · EverAfter", default: "Admin · EverAfter" },
  robots: { index: false, follow: false },
}

/**
 * Admin area chrome. Every page authorises the administrator itself (requireAdminSession) — the
 * menu is never the access control. Non-admins get a 404.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  const account = (
    <Suspense fallback={<AdminAccountSkeleton />}>
      <AdminAccount />
    </Suspense>
  )
  return (
    <div className="flex min-h-dvh flex-1 bg-background">
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <div className="flex items-center gap-3 px-7 pt-7 pb-8">
          <Wordmark />
          <Badge variant="outline">Admin</Badge>
        </div>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto px-4">
          <Suspense fallback={<AdminNavFallback />}>
            <AdminNav />
          </Suspense>
        </nav>
        <div className="border-t border-sidebar-border p-5">{account}</div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/90 px-5 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2">
            <Wordmark />
            <Badge variant="outline">Admin</Badge>
          </div>
          <AdminMobileNav account={account} />
        </header>
        <main id="main-content" className="flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  )
}
