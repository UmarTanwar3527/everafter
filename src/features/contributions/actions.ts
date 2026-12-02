"use server"

import { headers } from "next/headers"

import { applyPaymentEffects } from "@/features/contributions/effects"
import { receiptQuerySchema, simulateOutcomeSchema } from "@/features/contributions/schemas"
import {
  checkGuestContributionStatus,
  resumeGuestCheckout,
  startGuestContribution,
  verifyGuestCheckout,
} from "@/features/contributions/service"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import {
  simulatePayment,
  type CheckoutSession,
  type ContributionStatus,
} from "@/lib/payments/payment-service"
import { clientIp } from "@/lib/security/client-ip"

/**
 * Guest contribution Server Actions (no account needed). Thin wrappers around
 * features/contributions/service.ts, which the JSON API shares.
 */

async function context() {
  return { ip: clientIp(await headers()), context: "action" as const }
}

export async function startContributionAction(
  input: unknown
): Promise<ActionResult<CheckoutSession>> {
  return startGuestContribution(input, await context())
}

export async function resumeCheckoutAction(input: unknown): Promise<ActionResult<CheckoutSession>> {
  return resumeGuestCheckout(input, await context())
}

export async function verifyCheckoutAction(
  input: unknown
): Promise<ActionResult<{ status: ContributionStatus }>> {
  return verifyGuestCheckout(input, await context())
}

/** Polled by the "confirming your payment" page; asks the provider if the webhook is late. */
export async function checkContributionStatusAction(
  input: unknown
): Promise<ActionResult<{ status: ContributionStatus; isTest: boolean }>> {
  return checkGuestContributionStatus(input, await context())
}

/** Development only: completes a simulated checkout with the chosen outcome. */
export async function simulatePaymentAction(
  input: unknown
): Promise<ActionResult<{ status: ContributionStatus }>> {
  const parsed = receiptQuerySchema.extend({ outcome: simulateOutcomeSchema }).safeParse(input)
  if (!parsed.success) return fail("VALIDATION_ERROR", "Choose an outcome.")
  const result = await simulatePayment(
    parsed.data.contribution,
    parsed.data.token,
    parsed.data.outcome
  )
  if (!result.ok) return result
  applyPaymentEffects(result.data.effects, { context: "action" })
  return ok({ status: result.data.status })
}
