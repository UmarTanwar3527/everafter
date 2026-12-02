"use server"

import type { Route } from "next"
import { refresh } from "next/cache"
import { z } from "zod"

import { notifyWeddingPublished } from "@/features/notifications/service"
import { authoriseUser, authoriseWedding, type WeddingSession } from "@/features/weddings/access"
import { expireWeddingCacheFromAction } from "@/features/weddings/cache"
import { stepPath } from "@/features/weddings/onboarding"
import { getWeddingContextForUser } from "@/features/weddings/queries"
import {
  coupleSchema,
  customiseSchema,
  detailsSchema,
  privacySchema,
} from "@/features/weddings/schemas"
import {
  changeSlug,
  checkSlug,
  completeOnboardingStep,
  createWedding,
  publishWedding,
  saveCustomisation,
  saveDetails,
  savePrivacy,
  unpublishWedding,
  updateCouple,
  type Actor,
  type SlugCheck,
} from "@/features/weddings/service"
import { slugSchema } from "@/features/weddings/slug"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { analyticsUserId, trackServerEvent } from "@/lib/analytics/server"
import { runAfterResponse } from "@/lib/background"
import { isWithinRateLimit } from "@/lib/security/rate-limit"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Wedding Server Actions. Each one re-validates its input (never trusting the browser), authorises
 * through the Data Access Layer, delegates to the service, then refreshes the router so every
 * Server Component (including the dashboard layout) shows the saved state.
 */

type StepResult = ActionResult<{ next: Route }>

/** Guests see changes immediately: expire the cached public page (and sitemap when relevant). */
function refreshGuestPage(
  session: Pick<WeddingSession, "wedding">,
  options: { sitemap?: boolean } = {}
) {
  expireWeddingCacheFromAction({
    id: session.wedding.id,
    slugs: [session.wedding.slug],
    sitemap: options.sitemap,
  })
}

const actorFrom = (user: { id: string; emailConfirmed: boolean }): Actor => ({
  id: user.id,
  emailConfirmed: user.emailConfirmed,
})

/**
 * Step 2 (also the dashboard's "Couple" section): creates the wedding, or updates the names and
 * couple photo when it already exists.
 */
export async function saveCoupleAction(input: unknown): Promise<StepResult> {
  const parsed = coupleSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const user = await authoriseUser()
  if (!user.ok) return user
  const db = await createSupabaseServerClient()
  const context = await getWeddingContextForUser(user.data.id)

  if (context) {
    const result = await updateCouple(db, actorFrom(user.data), context, parsed.data)
    if (!result.ok) return result
    refreshGuestPage(context)
  } else {
    const result = await createWedding(db, actorFrom(user.data), parsed.data)
    if (!result.ok) return result
    trackServerEvent("wedding_created", analyticsUserId(user.data.id))
  }
  refresh()
  return ok({ next: stepPath(3) })
}

/** Step 3 (also the dashboard's "Wedding details" section). */
export async function saveDetailsAction(input: unknown): Promise<StepResult> {
  const parsed = detailsSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await saveDetails(await createSupabaseServerClient(), session.data, parsed.data)
  if (!result.ok) return result
  refreshGuestPage(session.data)
  refresh()
  return ok({ next: stepPath(4) })
}

/** Step 4 (also the dashboard's "Page design" section). */
export async function saveCustomisationAction(input: unknown): Promise<StepResult> {
  const parsed = customiseSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await saveCustomisation(
    await createSupabaseServerClient(),
    actorFrom(session.data.user),
    session.data,
    parsed.data
  )
  if (!result.ok) return result
  refreshGuestPage(session.data)
  refresh()
  return ok({ next: stepPath(5) })
}

/**
 * Continues past an onboarding step that has no form of its own: step 5 when items already exist
 * (e.g. added from the dashboard) and step 6 ("Looks good" on the preview).
 */
export async function continueOnboardingAction(step: unknown): Promise<StepResult> {
  const parsed = z.union([z.literal(5), z.literal(6)]).safeParse(step)
  if (!parsed.success) return fail("VALIDATION_ERROR", "That step can't be skipped.")

  const session = await authoriseWedding()
  if (!session.ok) return session
  const db = await createSupabaseServerClient()

  if (parsed.data === 5) {
    const { count, error } = await db
      .from("wishlist_items")
      .select("id", { count: "exact", head: true })
      .eq("wedding_id", session.data.wedding.id)
      .neq("status", "archived")
    if (error) return fail("INTERNAL_ERROR", "Something went wrong. Please try again.")
    if (!count) return fail("CONFLICT", "Add your first wishlist item to continue.")
  }

  const result = await completeOnboardingStep(db, session.data, parsed.data)
  if (!result.ok) return result
  refresh()
  return ok({ next: stepPath(parsed.data + 1) })
}

/** Dashboard › Privacy. */
export async function savePrivacyAction(input: unknown): Promise<ActionResult> {
  const parsed = privacySchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await savePrivacy(await createSupabaseServerClient(), session.data, parsed.data)
  if (result.ok) {
    refreshGuestPage(session.data, { sitemap: true })
    refresh()
  }
  return result
}

/** Live availability check while typing a new page address. */
export async function checkSlugAction(slug: unknown): Promise<ActionResult<SlugCheck>> {
  const parsed = z.string().max(100).safeParse(slug)
  if (!parsed.success) return ok({ status: "invalid" })

  const session = await authoriseWedding()
  if (!session.ok) return session
  if (!(await isWithinRateLimit(`slug-check:${session.data.user.id}`, 60, 60))) {
    return fail("RATE_LIMITED", "You're checking addresses very quickly. Please wait a moment.")
  }
  return checkSlug(
    await createSupabaseServerClient(),
    session.data,
    parsed.data.trim().toLowerCase()
  )
}

export async function changeSlugAction(input: unknown): Promise<ActionResult<{ slug: string }>> {
  const parsed = z.object({ slug: slugSchema }).safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await changeSlug(
    await createSupabaseServerClient(),
    session.data,
    parsed.data.slug
  )
  if (result.ok) {
    expireWeddingCacheFromAction({
      id: session.data.wedding.id,
      slugs: [session.data.wedding.slug, result.data.slug],
      sitemap: true,
    })
    refresh()
  }
  return result
}

export async function publishWeddingAction(): Promise<ActionResult> {
  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await publishWedding(
    await createSupabaseServerClient(),
    actorFrom(session.data.user),
    session.data
  )
  if (result.ok) {
    refreshGuestPage(session.data, { sitemap: true })
    const weddingId = session.data.wedding.id
    runAfterResponse("notify wedding published", () => notifyWeddingPublished(weddingId))
    trackServerEvent("wedding_published", analyticsUserId(session.data.user.id), {
      wedding_id: weddingId,
    })
    refresh()
  }
  return result
}

export async function unpublishWeddingAction(): Promise<ActionResult> {
  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await unpublishWedding(await createSupabaseServerClient(), session.data)
  if (result.ok) {
    refreshGuestPage(session.data, { sitemap: true })
    refresh()
  }
  return result
}
