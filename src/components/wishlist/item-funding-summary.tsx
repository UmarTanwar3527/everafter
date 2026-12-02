import { fundingTarget, isFundable, type DashboardItem } from "@/features/wishlist/types"
import { formatINR, summariseFunding } from "@/lib/money"

const availabilityLabels = {
  available: "Available",
  reserved: "Reserved by a guest",
  purchased: "Purchased",
} as const

/** Funding progress (dreams, cash-enabled gifts) or price and availability (gifts), as the couple sees it. */
export function ItemFundingSummary({ item }: { item: DashboardItem }) {
  const target = fundingTarget(item)
  if (isFundable(item) && target) {
    const summary = summariseFunding(target, item.raisedAmount)
    return (
      <div className="grid gap-1.5">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{formatINR(summary.raised)}</span> of{" "}
          {formatINR(summary.target)}
          {item.contributorCount > 0
            ? ` · ${item.contributorCount} ${item.contributorCount === 1 ? "guest" : "guests"}`
            : ""}
        </p>
        <div
          role="progressbar"
          aria-label={`${item.title} funding`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={summary.percent}
          className="h-1.5 max-w-64 overflow-hidden rounded-full bg-champagne-soft"
        >
          <div
            className={summary.isFullyFunded ? "h-full bg-sage-deep" : "h-full bg-rosewood"}
            style={{ width: `${summary.percent}%` }}
          />
        </div>
      </div>
    )
  }
  if (item.itemType === "physical") {
    return (
      <p className="text-sm text-muted-foreground">
        {item.productPrice ? formatINR(item.productPrice) : null}
        {item.allowReservation && item.availability
          ? ` · ${availabilityLabels[item.availability]}`
          : " · Reservations off"}
      </p>
    )
  }
  return null
}
