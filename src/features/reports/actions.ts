"use server"

import { headers } from "next/headers"

import { reportSchema } from "@/features/reports/schemas"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { clientIp } from "@/lib/security/client-ip"
import { GUEST_LIMITS, isWithinRateLimit } from "@/lib/security/rate-limit"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { getServerEnv } from "@/config/env"

/** "Report this page" from a public wedding page. Reviewed by administrators (/admin/reports). */
export async function submitReportAction(input: unknown): Promise<ActionResult> {
  const parsed = reportSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)
  // Honeypot filled: pretend success so bots learn nothing.
  if (parsed.data.website) return ok(undefined)

  const env = getServerEnv()
  if (!isSupabaseConfigured() || !env.SUPABASE_SECRET_KEY) {
    return fail(
      "SERVICE_UNAVAILABLE",
      "Reporting isn't available right now. Please try again later."
    )
  }
  const { limit, windowSeconds } = GUEST_LIMITS.report
  if (!(await isWithinRateLimit(`report:${clientIp(await headers())}`, limit, windowSeconds))) {
    return fail("RATE_LIMITED", "You've sent several reports recently. Please try again later.")
  }

  const { data, error } = await createSupabaseAdminClient().rpc("submit_wedding_report", {
    p_slug: parsed.data.slug,
    p_reason: parsed.data.reason,
    p_description: parsed.data.description,
    p_reporter_email: parsed.data.email,
  })
  if (error) {
    console.error("[reports] submit failed", { code: error.code })
    return fail("INTERNAL_ERROR", "Something went wrong on our side. Please try again in a moment.")
  }
  if (!data) return fail("NOT_FOUND", "We couldn't find that wedding page.")
  return ok(undefined)
}
