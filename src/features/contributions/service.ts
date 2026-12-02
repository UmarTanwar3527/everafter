import "server-only"

import { applyPaymentEffects } from "@/features/contributions/effects"
import { receiptQuerySchema, startContributionSchema } from "@/features/contributions/schemas"
import { getPublicItemSlug, getPublicWeddingView } from "@/features/weddings/public-queries"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { amountBand } from "@/lib/analytics/events"
import { trackServerEvent } from "@/lib/analytics/server"
import { checkoutVerificationSchema } from "@/lib/payments/payment-validation"
import {
  refreshCheckoutStatus,
  resumeCheckout,
  startCheckout,
  verifyCheckout,
  type CheckoutSession,
  type ContributionStatus,
} from "@/lib/payments/payment-service"
import { GUEST_LIMITS, isWithinRateLimit } from "@/lib/security/rate-limit"

/**
 * Guest contribution use cases, shared by the Server Actions (our UI) and the JSON API
 * (/api/contributions, /api/payments/*). Callers pass the client IP for rate limiting and say where
 * they run, so cache refreshes use the right Next.js API.
 */

type Context = { ip: string; context: "action" | "route" }

const RATE_LIMITED = fail(
  "RATE_LIMITED",
  "You're going a little fast. Please wait a moment and try again."
)

function withinLimit(name: keyof typeof GUEST_LIMITS, ip: string): Promise<boolean> {
  const { limit, windowSeconds } = GUEST_LIMITS[name]
  return isWithinRateLimit(`${name}:${ip}`, limit, windowSeconds)
}

export async function startGuestContribution(
  input: unknown,
  { ip }: Context
): Promise<ActionResult<CheckoutSession>> {
  const parsed = startContributionSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  // Bots fill hidden fields; people never see this one. Answer vaguely.
  if (parsed.data.website)
    return fail("VALIDATION_ERROR", "Please check your details and try again.")
  if (!(await withinLimit("startContribution", ip))) return RATE_LIMITED

  // The item must be on a live wedding page (the database re-checks this under a row lock).
  const slug = await getPublicItemSlug(parsed.data.itemId)
  const view = slug ? await getPublicWeddingView(slug) : null
  const item = view?.items.find((entry) => entry.id === parsed.data.itemId)
  if (!view || !item) return fail("NOT_FOUND", "This wishlist item is no longer available.")

  const result = await startCheckout(parsed.data, item.title)
  if (result.ok) {
    trackServerEvent("checkout_started", `c_${result.data.contributionId}`, {
      wedding_id: view.wedding.id,
      item_type: item.itemType,
      amount_band: amountBand(parsed.data.amount),
      anonymous: parsed.data.isAnonymous,
      has_message: parsed.data.message.length > 0,
      is_test: result.data.isTest,
    })
  }
  return result
}

export async function resumeGuestCheckout(
  input: unknown,
  { ip }: Context
): Promise<ActionResult<CheckoutSession>> {
  const parsed = receiptQuerySchema.safeParse(input)
  if (!parsed.success) return fail("NOT_FOUND", "We couldn't find that contribution.")
  if (!(await withinLimit("checkout", ip))) return RATE_LIMITED
  return resumeCheckout(parsed.data.contribution, parsed.data.token)
}

export async function verifyGuestCheckout(
  input: unknown,
  { ip, context }: Context
): Promise<ActionResult<{ status: ContributionStatus }>> {
  const parsed = checkoutVerificationSchema.safeParse(input)
  if (!parsed.success) return fail("VALIDATION_ERROR", "We couldn't verify this payment.")
  if (!(await withinLimit("checkout", ip))) return RATE_LIMITED
  const result = await verifyCheckout(parsed.data)
  if (!result.ok) return result
  applyPaymentEffects(result.data.effects, { context })
  return ok({ status: result.data.status })
}

export async function checkGuestContributionStatus(
  input: unknown,
  { ip, context }: Context
): Promise<ActionResult<{ status: ContributionStatus; isTest: boolean }>> {
  const parsed = receiptQuerySchema.safeParse(input)
  if (!parsed.success) return fail("NOT_FOUND", "We couldn't find that contribution.")
  if (!(await withinLimit("statusPolling", ip))) return RATE_LIMITED
  const result = await refreshCheckoutStatus(parsed.data.contribution, parsed.data.token)
  if (!result) return fail("NOT_FOUND", "We couldn't find that contribution.")
  applyPaymentEffects(result.effects, { context })
  return ok({ status: result.status, isTest: result.isTest })
}
