import "server-only"

import { getWebhookProvider } from "@/lib/payments/config"
import {
  applyProviderEvent,
  finishProviderEvent,
  recordProviderEvent,
  type PaymentEffect,
} from "@/lib/payments/payment-service"

/**
 * Razorpay webhook processing (docs/PAYMENT_FLOW.md §3, step 9–11):
 *   1. verify X-Razorpay-Signature over the exact raw body (constant time)
 *   2. store the event once (unique provider event id) — duplicates stop here
 *   3. apply it through the idempotent database functions
 *   4. mark it processed / ignored / failed
 * Responds 2xx once the event is durably stored and handled, or permanently unprocessable (so the
 * provider stops retrying); 5xx only for transient failures worth a retry.
 */

export interface WebhookResult {
  status: number
  body: { ok: boolean; message: string }
  effects: PaymentEffect[]
}

const respond = (
  status: number,
  message: string,
  effects: PaymentEffect[] = []
): WebhookResult => ({
  status,
  body: { ok: status < 300, message },
  effects,
})

/** Outcomes that will never succeed on retry; recorded for admin review instead. */
const PERMANENT_OUTCOMES = new Set([
  "unknown_order",
  "amount_mismatch",
  "unknown_payment",
  "not_refundable",
  "exceeds_payment",
])

export async function handleRazorpayWebhook(
  rawBody: string,
  headers: Headers
): Promise<WebhookResult> {
  const provider = getWebhookProvider()
  if (!provider) return respond(503, "Webhooks are not configured")

  if (!provider.verifyWebhookSignature(rawBody, headers.get("x-razorpay-signature"))) {
    console.warn("[webhook] invalid signature")
    return respond(400, "Invalid signature")
  }

  let event
  let payload: unknown
  try {
    payload = JSON.parse(rawBody)
    event = provider.parseWebhookEvent(rawBody, headers)
  } catch {
    console.error("[webhook] malformed payload with a valid signature")
    return respond(400, "Malformed payload")
  }

  let stored: { id: string } | null
  try {
    stored = await recordProviderEvent("razorpay", event, payload)
  } catch (error) {
    console.error("[webhook] could not store event", {
      message: error instanceof Error ? error.message : "unknown",
    })
    return respond(500, "Could not store event")
  }
  if (!stored) return respond(200, "Duplicate event")

  try {
    const result = await applyProviderEvent("razorpay", event, "webhook")
    if (result.outcome === "ignored") {
      await finishProviderEvent(stored.id, "ignored")
      return respond(200, "Ignored")
    }
    if (PERMANENT_OUTCOMES.has(result.outcome)) {
      await finishProviderEvent(stored.id, "failed", `Not applied: ${result.outcome}`)
      console.warn("[webhook] event needs review", {
        outcome: result.outcome,
        type: event.eventType,
      })
      return respond(200, "Recorded for review")
    }
    await finishProviderEvent(stored.id, "processed")
    return respond(200, "Processed", result.effects)
  } catch (error) {
    await finishProviderEvent(
      stored.id,
      "failed",
      error instanceof Error ? error.message : "unknown"
    )
    console.error("[webhook] processing failed", { type: event.eventType })
    return respond(500, "Processing failed")
  }
}
