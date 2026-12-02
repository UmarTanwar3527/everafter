import "server-only"

import { applyPaymentEffects } from "@/features/contributions/effects"
import {
  notifyStaleFailures,
  retryFailedEmails,
  sendReservationReminders,
} from "@/features/notifications/service"
import { MEDIA_BUCKET } from "@/lib/media"
import { reconcileStuckPayments } from "@/lib/payments/payment-service"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"

/**
 * Scheduled maintenance (Vercel Cron → /api/cron/maintenance). Every step is idempotent and isolated:
 * one failing step is reported and the others still run.
 */

export interface JobReport {
  step: string
  ok: boolean
  detail: string
}

async function step(name: string, run: () => Promise<string>): Promise<JobReport> {
  try {
    return { step: name, ok: true, detail: await run() }
  } catch (error) {
    console.error(`[maintenance] ${name} failed`, {
      message: error instanceof Error ? error.message : "unknown",
    })
    return { step: name, ok: false, detail: "failed (see server logs)" }
  }
}

export async function runMaintenance(): Promise<JobReport[]> {
  const db = createSupabaseAdminClient()
  return [
    await step("expire stale checkouts and holds", async () => {
      const { data, error } = await db.rpc("expire_stale_records").maybeSingle()
      if (error) throw new Error(error.code)
      return `${data?.contributions_expired ?? 0} contributions, ${data?.reservations_expired ?? 0} reservations expired`
    }),
    await step("reconcile stuck payments", async () => {
      const { checked, effects } = await reconcileStuckPayments()
      applyPaymentEffects(effects, { context: "route" })
      return `${checked} checked, ${effects.length} updated`
    }),
    await step("reservation reminders", async () => `${await sendReservationReminders()} sent`),
    await step("failed payment emails", async () => `${await notifyStaleFailures()} checked`),
    await step("retry failed emails", async () => `${await retryFailedEmails()} retried`),
    await step("remove orphaned uploads", async () => {
      const { data, error } = await db.rpc("find_orphaned_media", {
        p_min_age_hours: 24,
        p_limit: 200,
      })
      if (error) throw new Error(error.code)
      const names = (data ?? []).map((row) => row.name)
      if (names.length === 0) return "none"
      const removed = await db.storage.from(MEDIA_BUCKET).remove(names)
      if (removed.error) throw new Error(removed.error.message)
      return `${names.length} removed`
    }),
  ]
}
