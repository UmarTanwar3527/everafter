"use server"

import { refresh } from "next/cache"
import { z } from "zod"

import { authoriseAdmin } from "@/features/admin/access"
import { applyPaymentEffects } from "@/features/contributions/effects"
import { notifyAccountSuspension, notifyWeddingSuspension } from "@/features/notifications/service"
import { expireWeddingCacheFromAction } from "@/features/weddings/cache"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { runAfterResponse } from "@/lib/background"
import {
  reconcileOrder,
  refundContribution,
  reprocessStoredEvent,
} from "@/lib/payments/payment-service"
import { dbFailure } from "@/lib/supabase/errors"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"
import { sqlNullable } from "@/lib/supabase/rpc"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { rupeesField } from "@/lib/validation/rupees"

/**
 * Administrator decisions (PROJECT_BRIEF §17). Each action authorises the role server-side, then calls
 * a database function that re-checks the role and writes the change and its admin_actions record in
 * one transaction. Side effects (emails, cache refreshes) follow.
 */

const reason = z.string().trim().max(1000)

const OUTCOMES: Record<string, ActionResult<never>> = {
  not_found: fail("NOT_FOUND", "That record no longer exists."),
  duplicate: fail("CONFLICT", "That's already the case. Refresh to see the latest state."),
  not_allowed: fail("FORBIDDEN", "You can't do that to your own account."),
}

export async function setUserSuspensionAction(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({ userId: z.uuid(), suspend: z.boolean(), reason })
    .refine((value) => !value.suspend || value.reason.length >= 3, {
      path: ["reason"],
      message: "Give a reason (it's shared with the person)",
    })
    .safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  const session = await authoriseAdmin(["admin"])
  if (!session.ok) return session

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("admin_set_user_suspension", {
    p_user_id: parsed.data.userId,
    p_suspend: parsed.data.suspend,
    p_reason: parsed.data.reason,
  })
  if (error) return dbFailure(error, "set user suspension")
  if (data !== "applied") return OUTCOMES[data] ?? OUTCOMES.not_found

  // A suspended owner's pages disappear for guests (visibility requires an active owner).
  const { data: owned } = await supabase
    .from("weddings")
    .select("id")
    .eq("owner_id", parsed.data.userId)
  for (const wedding of owned ?? []) expireWeddingCacheFromAction({ id: wedding.id, sitemap: true })
  const { userId, suspend } = parsed.data
  const note = parsed.data.reason || null
  runAfterResponse("notify account status", () => notifyAccountSuspension(userId, suspend, note))
  refresh()
  return ok(undefined)
}

export async function setWeddingSuspensionAction(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({ weddingId: z.uuid(), suspend: z.boolean(), reason })
    .refine((value) => !value.suspend || value.reason.length >= 3, {
      path: ["reason"],
      message: "Give a reason (it's shared with the couple)",
    })
    .safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  const session = await authoriseAdmin(["admin"])
  if (!session.ok) return session

  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("admin_set_wedding_suspension", {
    p_wedding_id: parsed.data.weddingId,
    p_suspend: parsed.data.suspend,
    p_reason: parsed.data.reason,
  })
  if (error) return dbFailure(error, "set wedding suspension")
  if (data !== "applied") return OUTCOMES[data] ?? OUTCOMES.not_found

  const { data: wedding } = await supabase
    .from("weddings")
    .select("slug")
    .eq("id", parsed.data.weddingId)
    .maybeSingle()
  expireWeddingCacheFromAction({
    id: parsed.data.weddingId,
    slugs: wedding ? [wedding.slug] : [],
    sitemap: true,
  })
  const { weddingId, suspend } = parsed.data
  const note = parsed.data.reason || null
  runAfterResponse("notify wedding status", () => notifyWeddingSuspension(weddingId, suspend, note))
  refresh()
  return ok(undefined)
}

export async function reviewReportAction(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      reportId: z.uuid(),
      status: z.enum(["reviewing", "actioned", "dismissed"]),
      notes: z.string().trim().max(2000),
    })
    .refine((value) => value.status === "reviewing" || value.notes.length >= 3, {
      path: ["notes"],
      message: "Record what you decided and why",
    })
    .safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  const session = await authoriseAdmin(["admin", "support"])
  if (!session.ok) return session

  const { data, error } = await (
    await createSupabaseServerClient()
  ).rpc("admin_review_report", {
    p_report_id: parsed.data.reportId,
    p_status: parsed.data.status,
    p_notes: parsed.data.notes,
  })
  if (error) return dbFailure(error, "review report")
  if (data !== "applied") return OUTCOMES[data] ?? OUTCOMES.not_found
  refresh()
  return ok(undefined)
}

export async function saveCategoryAction(input: unknown): Promise<ActionResult> {
  const parsed = z
    .object({
      id: z.uuid().nullable(),
      slug: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens")
        .max(60),
      name: z.string().trim().min(1, "Enter a name").max(60),
      sortOrder: z.coerce.number().int().min(0).max(10_000),
      isActive: z.boolean(),
    })
    .safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  const session = await authoriseAdmin(["admin"])
  if (!session.ok) return session

  const { error } = await (
    await createSupabaseServerClient()
  ).rpc("admin_save_category", {
    p_id: sqlNullable(parsed.data.id),
    p_slug: parsed.data.slug,
    p_name: parsed.data.name,
    p_sort_order: parsed.data.sortOrder,
    p_is_active: parsed.data.isActive,
  })
  if (error) {
    if (error.code === "23505") {
      return fail("CONFLICT", "That category already exists.", { slug: ["This slug is taken"] })
    }
    return dbFailure(error, "save category")
  }
  refresh()
  return ok(undefined)
}

export async function refundContributionAction(
  input: unknown
): Promise<ActionResult<{ status: string }>> {
  const parsed = z
    .object({
      contributionId: z.uuid(),
      amount: rupeesField("the refund amount", { min: 100, max: 1_00_00_000_00 }),
      reason: z.string().trim().min(3, "Record why this is being refunded").max(500),
    })
    .safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  const session = await authoriseAdmin(["admin"])
  if (!session.ok) return session

  const result = await refundContribution({
    contributionId: parsed.data.contributionId,
    amount: parsed.data.amount,
    reason: parsed.data.reason,
    adminId: session.data.user.id,
  })
  if (!result.ok) return result
  applyPaymentEffects(result.data.effects, { context: "action" })
  refresh()
  return ok({ status: result.data.status })
}

/** Asks the payment provider for the latest state of an order and records it. */
export async function reconcilePaymentAction(
  paymentId: unknown
): Promise<ActionResult<{ outcome: string }>> {
  const parsed = z.uuid().safeParse(paymentId)
  if (!parsed.success) return fail("NOT_FOUND", "Payment not found")
  const session = await authoriseAdmin(["admin"])
  if (!session.ok) return session

  const { data: payment } = await (
    await createSupabaseServerClient()
  )
    .from("payments")
    .select("provider, provider_order_id, contribution_id")
    .eq("id", parsed.data)
    .maybeSingle()
  if (!payment) return fail("NOT_FOUND", "Payment not found")
  if (payment.provider !== "razorpay") {
    return fail("CONFLICT", "Simulated payments have no provider records to reconcile.")
  }
  try {
    const result = await reconcileOrder(payment.provider_order_id)
    applyPaymentEffects(result.effects, { context: "action" })
    await createSupabaseAdminClient().rpc("log_admin_action", {
      p_admin_id: session.data.user.id,
      p_action: "payment.reconcile",
      p_target_type: "contribution",
      p_target_id: payment.contribution_id,
      p_reason: "Manual reconciliation",
      p_metadata: { outcome: result.outcome },
    })
    refresh()
    return ok({ outcome: result.outcome })
  } catch {
    return fail(
      "SERVICE_UNAVAILABLE",
      "The payment provider couldn't be reached. Please try again."
    )
  }
}

/** Re-runs a stored webhook event that failed to process. */
export async function reprocessEventAction(
  eventId: unknown
): Promise<ActionResult<{ outcome: string }>> {
  const parsed = z.uuid().safeParse(eventId)
  if (!parsed.success) return fail("NOT_FOUND", "Event not found")
  const session = await authoriseAdmin(["admin"])
  if (!session.ok) return session
  try {
    const result = await reprocessStoredEvent(parsed.data)
    if (!result)
      return fail(
        "CONFLICT",
        "This event can't be reprocessed (already processed or not a Razorpay event)."
      )
    applyPaymentEffects(result.effects, { context: "action" })
    refresh()
    return ok({ outcome: result.outcome })
  } catch {
    return fail(
      "INTERNAL_ERROR",
      "Reprocessing failed again. Check the error recorded on the event."
    )
  }
}
