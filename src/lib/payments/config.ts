import "server-only"

import { getIntegrationStatus, getServerEnv } from "@/config/env"
import { percentToBps } from "@/features/contributions/fees"
import type { PaymentProvider } from "@/lib/payments/payment-provider"
import { RazorpayProvider } from "@/lib/payments/razorpay-provider"
import { TestPaymentProvider } from "@/lib/payments/test-provider"

/**
 * Which payment experience guests get, derived from validated configuration only (no request data), so
 * it is safe to read inside cached components.
 *
 *   disabled   — contributions are closed (PAYMENTS_ENABLED=false, or the server lacks its secret key)
 *   simulated  — local development with the simulator; nothing is charged
 *   test       — Razorpay test keys; nothing is charged
 *   live       — real money (requires PAYMENTS_LIVE_APPROVED=true)
 */
export type PaymentMode = "disabled" | "simulated" | "test" | "live"

export function getPaymentMode(): PaymentMode {
  const status = getIntegrationStatus()
  // Every payment operation writes through server-only database functions.
  if (!status.supabaseAdmin) return "disabled"
  switch (status.payments) {
    case "simulated":
      return "simulated"
    case "razorpay-test":
      return "test"
    case "razorpay-live":
      return "live"
    default:
      return "disabled"
  }
}

/** The guest convenience fee in basis points (GUEST_FEE_PERCENT, 2.5% by default). */
export function getGuestFeeBps(): number {
  return percentToBps(getServerEnv().GUEST_FEE_PERCENT)
}

/** Guests can contribute online. */
export function paymentsOpen(mode: PaymentMode = getPaymentMode()): boolean {
  return mode !== "disabled"
}

let cached: { mode: PaymentMode; provider: PaymentProvider | null } | undefined

/** The configured provider, or null when payments are disabled. */
export function getPaymentProvider(): PaymentProvider | null {
  const mode = getPaymentMode()
  if (cached?.mode === mode) return cached.provider

  const env = getServerEnv()
  let provider: PaymentProvider | null = null
  if (mode === "simulated") {
    provider = new TestPaymentProvider(env.NODE_ENV)
  } else if (mode === "test" || mode === "live") {
    // Startup validation guarantees all three values when payments are enabled.
    provider = new RazorpayProvider({
      keyId: env.RAZORPAY_KEY_ID ?? "",
      keySecret: env.RAZORPAY_KEY_SECRET ?? "",
      webhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? "",
    })
  }
  cached = { mode, provider }
  return provider
}

/**
 * The Razorpay provider for verifying webhooks, even if payments were switched off after checkouts
 * started (late webhooks must still be recorded). Null when Razorpay credentials are not configured.
 */
export function getWebhookProvider(): RazorpayProvider | null {
  const env = getServerEnv()
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET || !env.RAZORPAY_WEBHOOK_SECRET) return null
  return new RazorpayProvider({
    keyId: env.RAZORPAY_KEY_ID,
    keySecret: env.RAZORPAY_KEY_SECRET,
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
  })
}
