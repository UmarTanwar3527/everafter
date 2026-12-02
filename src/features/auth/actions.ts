"use server"

import { redirect } from "next/navigation"

import { publicEnv } from "@/config/public-env"
import { DEFAULT_AFTER_SIGN_IN } from "@/config/routes"
import {
  emailOnlySchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/features/auth/schemas"
import { getAuthService } from "@/features/auth/service"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { safeRedirectPath } from "@/lib/security/redirects"

/** Server Actions never trust client-side validation: every input is re-validated here. */

export async function registerAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const { fullName, email, password } = parsed.data
  return getAuthService().register({ fullName, email, password })
}

/** On success returns a same-site path to continue to (the `next` parameter, sanitised). */
export async function loginAction(
  input: unknown,
  next?: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const result = await getAuthService().signIn(parsed.data)
  if (!result.ok) return result
  return ok({ redirectTo: safeRedirectPath(next, DEFAULT_AFTER_SIGN_IN) })
}

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  return getAuthService().requestPasswordReset(parsed.data)
}

export async function resendVerificationAction(input: unknown): Promise<ActionResult> {
  const parsed = emailOnlySchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  return getAuthService().resendVerification(parsed.data)
}

/** Requires the recovery session created by the emailed reset link (see /auth/confirm). */
export async function resetPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  return getAuthService().updatePassword({ password: parsed.data.password })
}

export async function signOutAction(): Promise<void> {
  await getAuthService().signOut()
  redirect("/")
}

/**
 * Starts "Continue with Google". Returns the provider URL for the browser to follow; the session is
 * created when Google redirects back to /auth/callback. Only available when explicitly enabled.
 */
export async function googleSignInAction(next?: unknown): Promise<ActionResult<{ url: string }>> {
  if (!publicEnv.googleAuthEnabled) {
    return fail(
      "SERVICE_UNAVAILABLE",
      "Google sign-in isn't available. Please use your email instead."
    )
  }
  return getAuthService().startGoogleSignIn({ next: safeRedirectPath(next, DEFAULT_AFTER_SIGN_IN) })
}
