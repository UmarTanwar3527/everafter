"use client"

import { useEffect } from "react"

import { track } from "@/lib/analytics/client"
import type { ClientAnalyticsEvent, ClientEventInput } from "@/lib/analytics/events"

/** Records a page-level event once when the page is shown. Renders nothing. */
export function TrackEvent({
  event,
  properties,
}: {
  event: ClientAnalyticsEvent
  properties?: ClientEventInput["properties"]
}) {
  const serialised = JSON.stringify(properties ?? {})
  useEffect(() => {
    track(event, JSON.parse(serialised) as ClientEventInput["properties"])
  }, [event, serialised])
  return null
}
