import { NextResponse } from "next/server"

import { applyPaymentEffects } from "@/features/contributions/effects"
import { handleRazorpayWebhook } from "@/lib/payments/webhook-handler"

/**
 * POST /api/webhooks/razorpay — Razorpay webhook endpoint. The body is read raw (the signature covers
 * the exact bytes) and limited in size. Never cached.
 */
const MAX_BODY_BYTES = 256 * 1024

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0)
  if (length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, message: "Payload too large" }, { status: 413 })
  }
  const rawBody = await request.text()
  if (rawBody.length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, message: "Payload too large" }, { status: 413 })
  }

  const result = await handleRazorpayWebhook(rawBody, request.headers)
  applyPaymentEffects(result.effects, { context: "route" })
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  })
}
