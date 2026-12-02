import type { ClientAnalyticsEvent, ClientEventInput } from "@/lib/analytics/events"

/**
 * Browser-side analytics: a beacon to our own /api/analytics endpoint, which validates the event and
 * forwards it to PostHog from the server. No third-party script, no cookies; the id is random per tab
 * (sessionStorage) and never linked to a person. A no-op unless analytics is configured.
 */

const enabled = Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY)

function sessionId(): string {
  const key = "everafter.analytics-session"
  try {
    const existing = window.sessionStorage.getItem(key)
    if (existing) return existing
    const created = crypto.randomUUID().replaceAll("-", "")
    window.sessionStorage.setItem(key, created)
    return created
  } catch {
    return crypto.randomUUID().replaceAll("-", "")
  }
}

export function track(
  event: ClientAnalyticsEvent,
  properties: ClientEventInput["properties"] = {}
): void {
  if (!enabled || typeof window === "undefined") return
  const body = JSON.stringify({ event, sessionId: sessionId(), properties })
  try {
    const sent = navigator.sendBeacon?.(
      "/api/analytics",
      new Blob([body], { type: "application/json" })
    )
    if (!sent) {
      void fetch("/api/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => undefined)
    }
  } catch {
    // Analytics must never break the page.
  }
}
