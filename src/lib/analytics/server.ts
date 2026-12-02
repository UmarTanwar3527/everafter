import "server-only"

import { createHash } from "node:crypto"

import { getServerEnv } from "@/config/env"
import type { AnalyticsEvent } from "@/lib/analytics/events"
import { runAfterResponse } from "@/lib/background"

/**
 * Server-side PostHog capture (privacy-conscious by construction):
 *  - events are sent from our server, so PostHog never sees guests' IP addresses or browsers;
 *  - `$process_person_profile: false` — no person profiles are built;
 *  - user ids are hashed; guests are identified only by a random per-tab id or a record id;
 *  - only allow-listed events and properties exist (lib/analytics/events.ts).
 * Disabled (a no-op) unless NEXT_PUBLIC_POSTHOG_KEY is set.
 */

type Properties = Record<string, string | number | boolean | null>

/** Stable, non-reversible id for a signed-in user. */
export function analyticsUserId(userId: string): string {
  return `u_${createHash("sha256").update(`everafter-analytics:${userId}`).digest("hex").slice(0, 32)}`
}

async function send(
  event: AnalyticsEvent,
  distinctId: string,
  properties: Properties
): Promise<void> {
  const env = getServerEnv()
  if (!env.NEXT_PUBLIC_POSTHOG_KEY) return
  const host = (env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com").replace(/\/+$/, "")
  const response = await fetch(`${host}/i/v0/e/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: env.NEXT_PUBLIC_POSTHOG_KEY,
      event,
      distinct_id: distinctId,
      timestamp: new Date().toISOString(),
      properties: { ...properties, $process_person_profile: false, $lib: "everafter-server" },
    }),
    signal: AbortSignal.timeout(5_000),
    cache: "no-store",
  })
  if (!response.ok) throw new Error(`PostHog responded ${response.status}`)
}

/** Records an event after the response is sent; never throws and never delays the user. */
export function trackServerEvent(
  event: AnalyticsEvent,
  distinctId: string,
  properties: Properties = {}
): void {
  if (!getServerEnv().NEXT_PUBLIC_POSTHOG_KEY) return
  runAfterResponse(`analytics:${event}`, () => send(event, distinctId, properties))
}
