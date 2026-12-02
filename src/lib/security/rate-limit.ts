import "server-only"

import { createHash } from "node:crypto"

import { getServerEnv } from "@/config/env"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"

let warnedUnconfigured = false

/**
 * Named limits for guest-facing endpoints (per client IP unless noted). Kept in one place so the
 * numbers are easy to review and tune.
 */
export const GUEST_LIMITS = {
  /** Starting a contribution creates a pending row and a provider order. */
  startContribution: { limit: 12, windowSeconds: 600 },
  /** Checkout verification and resuming an open checkout. */
  checkout: { limit: 40, windowSeconds: 600 },
  /** Status polling from the pending page (also triggers on-demand reconciliation). */
  statusPolling: { limit: 180, windowSeconds: 600 },
  reserveGift: { limit: 6, windowSeconds: 600 },
  reservationAction: { limit: 30, windowSeconds: 600 },
  report: { limit: 5, windowSeconds: 3600 },
} as const

/**
 * Fixed-window rate limit backed by `public.check_rate_limit` (service role only).
 * Returns true when the call is allowed. Keys are hashed so no identifiers are stored in clear text.
 *
 * Fails OPEN when the secret key is not configured or the check itself errors: availability is
 * preferred over strict limiting. That is also acceptable for guest endpoints, because every guest
 * mutation needs the database (and the secret key) to do anything at all, and the database functions
 * enforce the business rules (limits, overfunding, one reservation per gift) regardless.
 */
export async function isWithinRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<boolean> {
  const env = getServerEnv()
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    if (!warnedUnconfigured) {
      console.warn("[rate-limit] SUPABASE_SECRET_KEY is not set; rate limits are not enforced.")
      warnedUnconfigured = true
    }
    return true
  }

  try {
    const { data, error } = await createSupabaseAdminClient().rpc("check_rate_limit", {
      p_key: createHash("sha256").update(key).digest("hex"),
      p_limit: limit,
      p_window_seconds: windowSeconds,
    })
    if (error) {
      console.error("[rate-limit] check failed", { code: error.code ?? "unknown" })
      return true
    }
    return data === true
  } catch (error) {
    console.error("[rate-limit] check failed", {
      name: error instanceof Error ? error.name : "unknown",
    })
    return true
  }
}
