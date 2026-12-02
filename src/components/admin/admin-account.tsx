import { LogOutIcon, ShieldIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { signOutAction } from "@/features/auth/actions"
import { requireAdminSession } from "@/features/admin/access"

/** The signed-in administrator, their role and sign out. */
export async function AdminAccount() {
  const { user, role } = await requireAdminSession()
  return (
    <div className="grid gap-3">
      <div className="grid min-w-0 gap-1">
        <p className="truncate text-sm font-medium">{user.fullName ?? user.email}</p>
        <Badge variant={role === "admin" ? "primary" : "soft"}>
          <ShieldIcon aria-hidden="true" />
          {role === "admin" ? "Administrator" : "Support"}
        </Badge>
      </div>
      <form action={signOutAction}>
        <Button type="submit" variant="outline" size="sm" className="w-full">
          <LogOutIcon aria-hidden="true" />
          Sign out
        </Button>
      </form>
    </div>
  )
}

export function AdminAccountSkeleton() {
  return <div className="h-20 animate-pulse rounded-xl bg-champagne-soft" aria-hidden="true" />
}
