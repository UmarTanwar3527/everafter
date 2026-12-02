import "server-only"

import { createHash } from "node:crypto"

import { getServerEnv } from "@/config/env"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"

let warnedUnconfigured = false

/**
 * Fixed-window rate limit backed by `public.check_rate_limit` (service role only).
 * Returns true when the call is allowed. Keys are hashed so no identifiers are stored in clear text.
 *
 * Fails OPEN when the secret key is not configured or the check itself errors: availability of the
 * couple's own dashboard is preferred over strict limiting. Public guest endpoints (Phases 4–6) must
 * decide their own failure mode explicitly.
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
