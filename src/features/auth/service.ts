import "server-only"

import { fail, type ActionResult } from "@/lib/action-result"

/**
 * Authentication service boundary.
 *
 * Supabase Auth is connected in Phase 2–3 (docs/PROJECT_PLAN.md). Until a Supabase project is
 * provisioned, every auth operation reports — truthfully — that accounts are not available yet,
 * instead of pretending to succeed. The Server Actions, validation and UI are final; only the
 * implementation behind these functions changes.
 */

const ACCOUNTS_NOT_OPEN =
  "Accounts aren't open yet — we're connecting our secure sign-in service. Please check back soon."

export interface AuthService {
  register(input: { fullName: string; email: string; password: string }): Promise<ActionResult>
  signIn(input: { email: string; password: string }): Promise<ActionResult>
  requestPasswordReset(input: { email: string }): Promise<ActionResult>
}

const unavailableAuthService: AuthService = {
  async register() {
    return fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN)
  },
  async signIn() {
    return fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN)
  },
  async requestPasswordReset() {
    return fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN)
  },
}

export function getAuthService(): AuthService {
  return unavailableAuthService
}
