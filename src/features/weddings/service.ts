import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { isAcceptableImage, removeReplacedImages } from "@/features/media/service"
import { unlockAfter } from "@/features/weddings/onboarding"
import type {
  CoupleValues,
  CustomiseValues,
  DetailsValues,
  PrivacyValues,
} from "@/features/weddings/schemas"
import {
  coupleSlugBase,
  isValidSlug,
  randomSlugSuffix,
  SLUG_MAX,
  slugCandidates,
} from "@/features/weddings/slug"
import { canManagePublishing, type WeddingContext } from "@/features/weddings/types"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { dbFailure, PG_ERROR } from "@/lib/supabase/errors"
import type { Database } from "@/types/database"

/**
 * Wedding business rules. Every function receives the user-scoped Supabase client, so RLS still
 * applies underneath these checks; the database triggers remain the final authority (e.g. editors
 * cannot publish even if a check here were bypassed).
 */

export type Db = SupabaseClient<Database>
type WeddingUpdate = Database["public"]["Tables"]["weddings"]["Update"]

export interface Actor {
  id: string
  emailConfirmed: boolean
}

const IMAGE_NOT_ALLOWED = fail("VALIDATION_ERROR", "Please upload that photo again.", {
  form: ["The photo could not be verified. Please upload it again."],
})

async function updateWedding(
  db: Db,
  weddingId: string,
  patch: WeddingUpdate,
  operation: string
): Promise<ActionResult> {
  const { data, error } = await db
    .from("weddings")
    .update(patch)
    .eq("id", weddingId)
    .select("id")
    .maybeSingle()
  if (error) return dbFailure(error, operation)
  // RLS hides rows the caller may not change, which surfaces as "no row updated".
  if (!data)
    return fail("NOT_FOUND", "We couldn't find your wedding. Please refresh and try again.")
  return ok(undefined)
}

function withSuffix(base: string, suffix: string): string {
  const room = SLUG_MAX - suffix.length - 1
  return `${base.slice(0, room).replace(/-+$/, "")}-${suffix}`
}

/** Step 2 for a new couple: creates the draft wedding with a unique address. */
export async function createWedding(
  db: Db,
  actor: Actor,
  input: CoupleValues,
  { random = Math.random }: { random?: () => number } = {}
): Promise<ActionResult<{ weddingId: string }>> {
  // Before the wedding exists, photos can only come from the user's own folder.
  if (!isAcceptableImage(input.profileImage, null, { userId: actor.id })) return IMAGE_NOT_ALLOWED

  const base = coupleSlugBase(input.partnerOneName, input.partnerTwoName)
  const suggestion = await db.rpc("first_available_slug", {
    p_candidates: slugCandidates(base, { random }),
  })
  if (suggestion.error) return dbFailure(suggestion.error, "suggestSlug")

  let slug = suggestion.data ?? withSuffix(base, randomSlugSuffix(6, random))
  // Another couple may claim the same address between the check and the insert; retry with a suffix.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await db
      .from("weddings")
      .insert({
        owner_id: actor.id,
        partner_one_name: input.partnerOneName,
        partner_two_name: input.partnerTwoName,
        profile_image: input.profileImage,
        slug,
        onboarding_step: unlockAfter(2, 1),
      })
      .select("id")
      .single()
    if (!error) return ok({ weddingId: data.id })
    if (error.code !== PG_ERROR.uniqueViolation) return dbFailure(error, "createWedding")
    slug = withSuffix(base, randomSlugSuffix(6, random))
  }
  return fail("CONFLICT", "We couldn't reserve a page address for you. Please try again.")
}

/** Step 2 for an existing wedding: update the names and couple photo. */
export async function updateCouple(
  db: Db,
  actor: Actor,
  { wedding }: WeddingContext,
  input: CoupleValues
): Promise<ActionResult<{ weddingId: string }>> {
  const scope = { weddingId: wedding.id, userId: actor.id }
  if (!isAcceptableImage(input.profileImage, wedding.profileImage, scope)) return IMAGE_NOT_ALLOWED

  const result = await updateWedding(
    db,
    wedding.id,
    {
      partner_one_name: input.partnerOneName,
      partner_two_name: input.partnerTwoName,
      profile_image: input.profileImage,
      onboarding_step: unlockAfter(2, wedding.onboardingStep),
    },
    "updateCouple"
  )
  if (!result.ok) return result
  if (input.profileImage !== wedding.profileImage) {
    await removeReplacedImages(db, [wedding.profileImage], scope)
  }
  return ok({ weddingId: wedding.id })
}

/** Step 3. */
export async function saveDetails(
  db: Db,
  { wedding }: WeddingContext,
  input: DetailsValues
): Promise<ActionResult> {
  return updateWedding(
    db,
    wedding.id,
    {
      wedding_date: input.weddingDate,
      city: input.city,
      venue: input.venue,
      story: input.story,
      onboarding_step: unlockAfter(3, wedding.onboardingStep),
    },
    "saveDetails"
  )
}

/** Step 4. */
export async function saveCustomisation(
  db: Db,
  actor: Actor,
  { wedding }: WeddingContext,
  input: CustomiseValues
): Promise<ActionResult> {
  const scope = { weddingId: wedding.id, userId: actor.id }
  if (!isAcceptableImage(input.coverImage, wedding.coverImage, scope)) return IMAGE_NOT_ALLOWED

  const result = await updateWedding(
    db,
    wedding.id,
    {
      title: input.title,
      welcome_message: input.welcomeMessage,
      cover_image: input.coverImage,
      onboarding_step: unlockAfter(4, wedding.onboardingStep),
    },
    "saveCustomisation"
  )
  if (!result.ok) return result
  if (input.coverImage !== wedding.coverImage) {
    await removeReplacedImages(db, [wedding.coverImage], scope)
  }
  return ok(undefined)
}

/** Marks an onboarding step as done (used by the preview step, which has no form). */
export async function completeOnboardingStep(
  db: Db,
  { wedding }: WeddingContext,
  step: number
): Promise<ActionResult> {
  const next = unlockAfter(step, wedding.onboardingStep)
  if (next === wedding.onboardingStep) return ok(undefined)
  return updateWedding(db, wedding.id, { onboarding_step: next }, "completeOnboardingStep")
}

export async function savePrivacy(
  db: Db,
  { wedding }: WeddingContext,
  input: PrivacyValues
): Promise<ActionResult> {
  return updateWedding(
    db,
    wedding.id,
    {
      show_date: input.showDate,
      show_venue: input.showVenue,
      show_city: input.showCity,
      show_contributor_names: input.showContributorNames,
      show_contribution_amounts: input.showContributionAmounts,
      show_guest_messages: input.showGuestMessages,
      allow_anonymous: input.allowAnonymous,
      allow_search_indexing: input.allowSearchIndexing,
      min_contribution: input.minContribution,
      max_contribution: input.maxContribution,
    },
    "savePrivacy"
  )
}

export type SlugCheck =
  { status: "current" } | { status: "available" } | { status: "taken" } | { status: "invalid" }

export async function checkSlug(
  db: Db,
  { wedding }: WeddingContext,
  slug: string
): Promise<ActionResult<SlugCheck>> {
  if (slug === wedding.slug) return ok({ status: "current" })
  if (!isValidSlug(slug)) return ok({ status: "invalid" })
  const { data, error } = await db.rpc("is_slug_available", { p_slug: slug })
  if (error) return dbFailure(error, "checkSlug")
  return ok({ status: data ? "available" : "taken" })
}

const ONLY_THE_COUPLE = fail(
  "FORBIDDEN",
  "Only the couple can publish the page or change its address. Ask them to do it for you."
)

export async function changeSlug(
  db: Db,
  context: WeddingContext,
  slug: string
): Promise<ActionResult<{ slug: string }>> {
  if (!canManagePublishing(context.role)) return ONLY_THE_COUPLE
  if (slug === context.wedding.slug) return ok({ slug })
  const result = await updateWedding(db, context.wedding.id, { slug }, "changeSlug")
  if (!result.ok && result.error.code === "CONFLICT") {
    return fail("CONFLICT", "That address was just taken. Please choose another.", {
      slug: ["That address is taken"],
    })
  }
  return result.ok ? ok({ slug }) : result
}

/**
 * Publishing requires: the couple (not an editor), a confirmed email, a page that isn't suspended,
 * and at least one active, visible wishlist item so guests never land on an empty page.
 */
export async function publishWedding(
  db: Db,
  actor: Actor,
  context: WeddingContext
): Promise<ActionResult> {
  const { wedding } = context
  if (!canManagePublishing(context.role)) return ONLY_THE_COUPLE
  if (wedding.suspendedAt) {
    return fail("FORBIDDEN", "This page has been suspended by EverAfter. Please contact support.")
  }
  if (!actor.emailConfirmed) {
    return fail("FORBIDDEN", "Please confirm your email address before publishing.")
  }

  const { count, error } = await db
    .from("wishlist_items")
    .select("id", { count: "exact", head: true })
    .eq("wedding_id", wedding.id)
    .eq("status", "active")
    .eq("is_public", true)
  if (error) return dbFailure(error, "publishWedding.count")
  if (!count) {
    return fail(
      "CONFLICT",
      "Add at least one active wishlist item that's visible to guests before publishing."
    )
  }

  return updateWedding(
    db,
    wedding.id,
    { status: "published", is_public: true, onboarding_step: 7 },
    "publishWedding"
  )
}

/** Takes the page offline immediately; the address and everything on it are kept. */
export async function unpublishWedding(db: Db, context: WeddingContext): Promise<ActionResult> {
  if (!canManagePublishing(context.role)) return ONLY_THE_COUPLE
  return updateWedding(
    db,
    context.wedding.id,
    { status: "draft", is_public: false },
    "unpublishWedding"
  )
}
