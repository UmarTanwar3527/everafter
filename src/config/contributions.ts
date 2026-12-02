import type { Paise } from "@/lib/money"

/**
 * Platform defaults for contributions. Couples can tighten the limits per wedding (Phase 3);
 * the server always enforces them (Phase 4/5).
 *
 * The ₹101 minimum and ₹5,00,000 maximum are product assumptions pending business confirmation
 * (payment-provider limits and compliance may require different values).
 */
export const DEFAULT_SUGGESTED_AMOUNTS: readonly Paise[] = [
  10_100, 50_100, 100_100, 200_100, 500_100,
]

export const DEFAULT_MIN_CONTRIBUTION: Paise = 10_100
export const DEFAULT_MAX_CONTRIBUTION: Paise = 50_000_000
