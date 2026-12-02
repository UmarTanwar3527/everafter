"use server"

import { getAuthService } from "@/features/auth/service"
import { forgotPasswordSchema, loginSchema, registerSchema } from "@/features/auth/schemas"
import { validationFailure, type ActionResult } from "@/lib/action-result"

/** Server Actions never trust client-side validation: every input is re-validated here. */

export async function registerAction(input: unknown): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const { fullName, email, password } = parsed.data
  return getAuthService().register({ fullName, email, password })
}

export async function loginAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  return getAuthService().signIn(parsed.data)
}

export async function forgotPasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  return getAuthService().requestPasswordReset(parsed.data)
}
