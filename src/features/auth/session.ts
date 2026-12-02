import "server-only"

import { cache } from "react"
import type { Route } from "next"
import { notFound, redirect } from "next/navigation"

import { isSupabaseConfigured } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Data Access Layer for authentication (docs/ARCHITECTURE.md §5).
 * Every protected page, Server Action and Route Handler calls one of these first —
 * proxy.ts redirects are only an optimisation. Reads cookies, so callers must render inside
 * <Suspense> (Cache Components) and must never wrap the result in "use cache".
 */

export interface SessionUser {
  id: string
  email: string | null
  emailConfirmed: boolean
}

export interface SessionProfile extends SessionUser {
  fullName: string | null
  status: "active" | "suspended"
}

/** The verified current user, or null. Memoised per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured()) return null
  const supabase = await createSupabaseServerClient()
  // getUser() validates the session with the Auth server — authoritative, unlike reading the cookie.
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) return null
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    emailConfirmed: Boolean(data.user.email_confirmed_at),
  }
})

/** Current user with profile; suspended accounts are treated as signed out for protected areas. */
export const getCurrentProfile = cache(async (): Promise<SessionProfile | null> => {
  const user = await getCurrentUser()
  if (!user) return null
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase
    .from("profiles")
    .select("full_name, status")
    .eq("id", user.id)
    .maybeSingle()
  if (!data) return null
  return {
    ...user,
    fullName: data.full_name,
    status: data.status === "suspended" ? "suspended" : "active",
  }
})

/** Requires an active, signed-in user; otherwise redirects to sign in and returns afterwards. */
export async function requireUser(returnTo: string = "/"): Promise<SessionProfile> {
  const profile = await getCurrentProfile()
  if (profile?.status === "suspended") {
    redirect("/login?error=account_suspended")
  }
  if (!profile) {
    redirect(`/login?next=${encodeURIComponent(returnTo)}` as Route)
  }
  return profile
}

/** Requires a platform administrator. Non-admins get a 404 so the admin area's existence is not revealed. */
export async function requireAdmin(returnTo: string = "/admin"): Promise<SessionProfile> {
  const profile = await requireUser(returnTo)
  const supabase = await createSupabaseServerClient()
  const { data } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", profile.id)
    .maybeSingle()
  if (!data) notFound()
  return profile
}
