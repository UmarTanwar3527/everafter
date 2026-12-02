"use server"

import { refresh } from "next/cache"

import { profileSchema } from "@/features/account/schemas"
import { getAuthService } from "@/features/auth/service"
import { authoriseUser } from "@/features/weddings/access"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { dbFailure } from "@/lib/supabase/errors"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/** Settings › Account: the user's own name (RLS allows only full_name, avatar_url and phone). */
export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const user = await authoriseUser()
  if (!user.ok) return user

  const db = await createSupabaseServerClient()
  const { data, error } = await db
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", user.data.id)
    .select("id")
    .maybeSingle()
  if (error) return dbFailure(error, "updateProfile")
  if (!data) return fail("NOT_FOUND", "We couldn't find your account. Please sign in again.")
  refresh()
  return ok(undefined)
}

/** Settings › Account: emails a password-reset link to the signed-in user's own address. */
export async function sendPasswordResetAction(): Promise<ActionResult> {
  const user = await authoriseUser()
  if (!user.ok) return user
  if (!user.data.email) return fail("VALIDATION_ERROR", "Your account has no email address.")
  return getAuthService().requestPasswordReset({ email: user.data.email })
}
