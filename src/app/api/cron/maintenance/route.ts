import { connection, NextResponse } from "next/server"

import { getServerEnv } from "@/config/env"
import { runMaintenance } from "@/features/maintenance/jobs"
import { safeEqual } from "@/lib/security/tokens"

/**
 * GET /api/cron/maintenance — scheduled by Vercel Cron (vercel.json), which sends
 * `Authorization: Bearer $CRON_SECRET`. Any other scheduler can call it the same way.
 */
export const maxDuration = 60

export async function GET(request: Request) {
  // Always evaluated per request (never prerendered at build time, whatever the build environment holds).
  await connection()
  const env = getServerEnv()
  if (!env.CRON_SECRET || !env.SUPABASE_SECRET_KEY) {
    return NextResponse.json(
      { ok: false, message: "Scheduled jobs are not configured" },
      { status: 503 }
    )
  }
  const header = request.headers.get("authorization") ?? ""
  if (!safeEqual(header, `Bearer ${env.CRON_SECRET}`)) {
    return NextResponse.json({ ok: false, message: "Unauthorised" }, { status: 401 })
  }
  const steps = await runMaintenance()
  return NextResponse.json(
    { ok: steps.every((entry) => entry.ok), steps },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  )
}
