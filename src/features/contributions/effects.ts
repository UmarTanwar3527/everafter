import "server-only"

import { expireWeddingCache, expireWeddingCacheFromAction } from "@/features/weddings/cache"
import { notifyContributionPaid, notifyRefundProcessed } from "@/features/notifications/service"
import { amountBand } from "@/lib/analytics/events"
import { trackServerEvent } from "@/lib/analytics/server"
import { runAfterResponse } from "@/lib/background"
import type { PaymentEffect } from "@/lib/payments/payment-service"

/**
 * What happens after money moves: the guest page shows new progress, the guest and the couple are
 * notified, and analytics records the conversion. Emails and analytics run after the response and
 * can never undo the payment itself. Failed payments email the guest from the scheduled job instead,
 * so a quick successful retry doesn't produce a "failed" email.
 */
export function applyPaymentEffects(
  effects: readonly PaymentEffect[],
  { context }: { context: "action" | "route" }
): void {
  for (const effect of effects) {
    switch (effect.kind) {
      case "paid":
        if (context === "action") expireWeddingCacheFromAction({ id: effect.weddingId })
        else expireWeddingCache({ id: effect.weddingId })
        runAfterResponse("notify contribution paid", () =>
          notifyContributionPaid(effect.contributionId)
        )
        trackServerEvent("contribution_completed", `c_${effect.contributionId}`, {
          wedding_id: effect.weddingId,
          amount_band: amountBand(effect.amount),
          is_test: effect.isTest,
        })
        if (effect.flagged) {
          console.warn("[payments] contribution flagged for review", {
            contribution: effect.contributionId,
            reason: effect.flagged,
          })
        }
        break
      case "refunded":
        if (context === "action") expireWeddingCacheFromAction({ id: effect.weddingId })
        else expireWeddingCache({ id: effect.weddingId })
        runAfterResponse("notify refund", () =>
          notifyRefundProcessed(effect.contributionId, effect.refundId, effect.amount)
        )
        break
      case "failed":
        break
    }
  }
}
