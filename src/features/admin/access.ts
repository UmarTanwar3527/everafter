import "server-only"

import { notFound } from "next/navigation"

import { getCurrentProfile, requireUser, type SessionProfile } from "@/features/auth/session"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Admin Data Access Layer. Roles come from `admin_users` (server-side only, never from the client):
 *   admin   — everything
 *   support — read everything, review reports
 * The database checks the role again inside every admin function.
 */

export type AdminRole = "admin" | "support"

export interface AdminSession {
  user: SessionProfile
  role: AdminRole
}

async function roleFor(userId: string): Promise<AdminRole | null> {
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle()
  return data?.role === "admin" || data?.role === "support" ? data.role : null
}

/** For admin pages. Non-admins get a 404 so the admin area's existence is not revealed. */
export async function requireAdminSession(returnTo = "/admin"): Promise<AdminSession> {
  const user = await requireUser(returnTo)
  const role = await roleFor(user.id)
  if (!role) notFound()
  return { user, role }
}

/** For admin Server Actions and API routes. */
export async function authoriseAdmin(
  roles: readonly AdminRole[] = ["admin", "support"]
): Promise<ActionResult<AdminSession>> {
  const user = await getCurrentProfile()
  if (!user) return fail("UNAUTHENTICATED", "Your session has ended. Please sign in again.")
  if (user.status !== "active") return fail("FORBIDDEN", "This account is suspended.")
  const role = await roleFor(user.id)
  if (!role) return fail("NOT_FOUND", "Not found")
  if (!roles.includes(role))
    return fail("FORBIDDEN", "Your role can't do that. Ask an administrator.")
  return ok({ user, role })
}
