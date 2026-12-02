import { NextResponse } from "next/server"

import { clientEventSchema } from "@/lib/analytics/events"
import { trackServerEvent } from "@/lib/analytics/server"

/**
 * POST /api/analytics — receives allow-listed product events from the browser and forwards them to
 * PostHog from the server (guests' IP addresses and browsers never reach the analytics provider).
 * Unknown events and properties are dropped. Always 204: analytics must never affect the page.
 */
export async function POST(request: Request) {
  const text = await request.text().catch(() => "")
  if (text.length > 0 && text.length <= 2048) {
    try {
      const parsed = clientEventSchema.safeParse(JSON.parse(text))
      if (parsed.success) {
        trackServerEvent(parsed.data.event, `s_${parsed.data.sessionId}`, parsed.data.properties)
      }
    } catch {
      // Ignore malformed input.
    }
  }
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } })
}
