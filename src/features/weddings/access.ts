import "server-only"

import { redirect } from "next/navigation"

import { getCurrentProfile, requireUser, type SessionProfile } from "@/features/auth/session"
import { canOpenStep, stepPath } from "@/features/weddings/onboarding"
import { getWeddingContextForUser } from "@/features/weddings/queries"
import type { WeddingContext } from "@/features/weddings/types"
import { fail, ok, type ActionResult } from "@/lib/action-result"

/**
 * Data Access Layer for wedding pages and actions (docs/ARCHITECTURE.md §5). Reads the session, so
 * callers render inside <Suspense> and never cache the result.
 */

export interface WeddingSession extends WeddingContext {
  user: SessionProfile
}

/** For dashboard pages: requires a signed-in member with a wedding; otherwise starts onboarding. */
export async function requireWedding(returnTo: string = "/dashboard"): Promise<WeddingSession> {
  const user = await requireUser(returnTo)
  const context = await getWeddingContextForUser(user.id)
  if (!context) redirect("/onboarding")
  return { ...context, user }
}

/** For onboarding pages: the wedding may not exist yet (step 2 creates it). */
export async function requireOnboardingSession(
  returnTo: string = "/onboarding"
): Promise<{ user: SessionProfile; context: WeddingContext | null }> {
  const user = await requireUser(returnTo)
  return { user, context: await getWeddingContextForUser(user.id) }
}

/**
 * For onboarding steps 3–7: the wedding must exist and the step must be unlocked; otherwise the couple
 * is sent to the furthest step they have reached.
 */
export async function requireOnboardingStep(
  step: number,
  returnTo: string
): Promise<WeddingSession> {
  const { user, context } = await requireOnboardingSession(returnTo)
  if (!context) redirect("/onboarding/couple")
  if (!canOpenStep(step, context.wedding.onboardingStep)) {
    redirect(stepPath(context.wedding.onboardingStep))
  }
  return { ...context, user }
}

/** For Server Actions: the same checks, reported as results instead of redirects. */
export async function authoriseUser(): Promise<ActionResult<SessionProfile>> {
  const user = await getCurrentProfile()
  if (!user) return fail("UNAUTHENTICATED", "Your session has ended. Please sign in again.")
  if (user.status !== "active") {
    return fail("FORBIDDEN", "This account is suspended. Please contact support.")
  }
  return ok(user)
}

export async function authoriseWedding(): Promise<ActionResult<WeddingSession>> {
  const user = await authoriseUser()
  if (!user.ok) return user
  const context = await getWeddingContextForUser(user.data.id)
  if (!context) return fail("NOT_FOUND", "Please set up your wedding first.")
  return ok({ ...context, user: user.data })
}
