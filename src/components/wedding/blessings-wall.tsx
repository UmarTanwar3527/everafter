import { HeartIcon } from "lucide-react"

import type { PublicBlessing } from "@/features/weddings/public-view"
import { formatShortDate } from "@/lib/dates"
import { formatINR } from "@/lib/money"

/**
 * Verified blessings as guests may see them. The database has already applied the couple's privacy
 * settings (names, messages, amounts, anonymity), so this only formats what it receives.
 */
export function BlessingsWall({
  blessings,
  showItemTitle = true,
  heading = "Blessings from loved ones",
  headingId = "blessings-heading",
}: {
  blessings: PublicBlessing[]
  showItemTitle?: boolean
  heading?: string
  headingId?: string
}) {
  if (blessings.length === 0) return null

  return (
    <section aria-labelledby={headingId} className="grid gap-8">
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 text-center">
        <HeartIcon className="size-6 text-rosewood" aria-hidden="true" />
        <h2 id={headingId} className="text-3xl leading-tight sm:text-4xl">
          {heading}
        </h2>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {blessings.map((blessing) => (
          <li
            key={blessing.id}
            className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6 shadow-soft"
          >
            {blessing.message ? (
              <p className="font-editorial text-xl leading-snug text-espresso italic">
                &ldquo;{blessing.message}&rdquo;
              </p>
            ) : null}
            <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
              <p className="font-medium text-foreground">{blessing.displayName ?? "A loved one"}</p>
              {blessing.amount !== null ? (
                <p className="font-semibold text-rosewood-deep tabular-nums">
                  {formatINR(blessing.amount)}
                </p>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              {showItemTitle ? <>Towards {blessing.itemTitle} · </> : null}
              <time dateTime={blessing.givenAt}>{formatShortDate(blessing.givenAt)}</time>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
