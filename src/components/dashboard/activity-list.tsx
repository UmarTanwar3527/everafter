import { GiftIcon, HandCoinsIcon, PackageCheckIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { ActivityEntry } from "@/features/weddings/queries"
import { formatDateTime } from "@/lib/dates"
import { formatINR } from "@/lib/money"

const icons = {
  contribution: HandCoinsIcon,
  gift_reserved: GiftIcon,
  gift_purchased: PackageCheckIcon,
} as const

function describe(entry: ActivityEntry): React.ReactNode {
  const who = <span className="font-medium text-foreground">{entry.guestName}</span>
  const what = <span className="font-medium text-foreground">{entry.itemTitle}</span>
  switch (entry.kind) {
    case "contribution":
      return (
        <>
          {who} contributed {entry.amount !== null ? formatINR(entry.amount) : null} to {what}
        </>
      )
    case "gift_reserved":
      return (
        <>
          {who} reserved {what}
        </>
      )
    case "gift_purchased":
      return (
        <>
          {who} says they bought {what}
        </>
      )
  }
}

/** Recent verified contributions and gift reservations, newest first. */
export function ActivityList({ entries }: { entries: ActivityEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-espresso/20 p-6 text-sm text-muted-foreground">
        Nothing yet. Once you share your page, contributions and gift reservations will appear here.
      </p>
    )
  }

  return (
    <ol className="grid gap-4">
      {entries.map((entry, index) => {
        const Icon = icons[entry.kind]
        return (
          <li key={`${entry.kind}-${entry.occurredAt}-${index}`} className="flex gap-3">
            <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-champagne-soft">
              <Icon className="size-4 text-rosewood-deep" aria-hidden="true" />
            </span>
            <div className="grid min-w-0 grid-cols-1 gap-1">
              <p className="text-sm text-muted-foreground">{describe(entry)}</p>
              {entry.message ? (
                <p className="font-editorial text-lg leading-snug text-foreground italic">
                  &ldquo;{entry.message}&rdquo;
                </p>
              ) : null}
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <time dateTime={entry.occurredAt}>{formatDateTime(entry.occurredAt)}</time>
                {entry.isAnonymous ? (
                  <Badge variant="outline">Anonymous to other guests</Badge>
                ) : null}
                {entry.isTest ? <Badge variant="test">Test</Badge> : null}
                {entry.kind === "gift_purchased" ? (
                  <span>(guest-confirmed, not verified)</span>
                ) : null}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
