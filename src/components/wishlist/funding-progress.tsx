import { cn } from "cn"

import { formatINR, summariseFunding, type Paise } from "@/lib/money"

interface FundingProgressProps {
  /**
   * Verified total (paid minus refunds) in paise. Null when the couple keeps amounts private: the
   * meter then shows `percent` only and never rupee totals.
   */
  raised: Paise | null
  /** Percentage funded (0–100), used when `raised` is null. */
  percent?: number
  target: Paise
  /** Omit to hide the contributor count (privacy settings). */
  contributors?: number
  /** When false, amounts raised are hidden and only the percentage is shown (privacy settings). */
  showAmounts?: boolean
  tone?: "default" | "light"
  className?: string
}

/** Server-rendered funding meter — no client JavaScript needed. */
export function FundingProgress({
  raised,
  percent,
  target,
  contributors,
  showAmounts: showAmountsProp = true,
  tone = "default",
  className,
}: FundingProgressProps) {
  const known = raised !== null
  const showAmounts = showAmountsProp && known
  const summary = known
    ? summariseFunding(target, raised)
    : {
        target,
        raised: 0,
        remaining: 0,
        percent: Math.min(100, Math.max(0, Math.floor(percent ?? 0))),
        isFullyFunded: (percent ?? 0) >= 100,
        overfunded: 0,
      }
  const light = tone === "light"

  return (
    <div className={cn("grid gap-2.5", className)}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        {showAmounts ? (
          <p className={cn("text-muted-foreground", light && "text-warm-white/80")}>
            <span className={cn("font-semibold text-foreground", light && "text-warm-white")}>
              {formatINR(summary.raised)}
            </span>{" "}
            of {formatINR(summary.target)}
          </p>
        ) : (
          <p className={cn("text-muted-foreground", light && "text-warm-white/80")}>
            Goal {formatINR(summary.target)}
          </p>
        )}
        <p
          className={cn("font-semibold text-rosewood-deep tabular-nums", light && "text-champagne")}
        >
          {summary.percent}%
        </p>
      </div>

      <div
        role="progressbar"
        aria-label="Funding progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={summary.percent}
        aria-valuetext={`${summary.percent}% funded`}
        className={cn(
          "h-2 overflow-hidden rounded-full bg-champagne-soft",
          light && "bg-warm-white/20"
        )}
      >
        <div
          className={cn(
            "h-full rounded-full bg-rosewood transition-[width] duration-700 ease-elegant",
            summary.isFullyFunded && "bg-sage-deep",
            light && !summary.isFullyFunded && "bg-champagne"
          )}
          style={{ width: `${summary.percent}%` }}
        />
      </div>

      <p className={cn("text-xs text-muted-foreground", light && "text-warm-white/75")}>
        {contributors !== undefined ? (
          <>
            {contributors} {contributors === 1 ? "loved one" : "loved ones"}
            {" · "}
          </>
        ) : null}
        {summary.isFullyFunded
          ? "Dream fully funded"
          : showAmounts
            ? `${formatINR(summary.remaining)} to go`
            : "Still growing"}
      </p>
    </div>
  )
}
