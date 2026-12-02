import type { Route } from "next"
import Link from "next/link"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { queryString } from "@/lib/search-params"

/** Previous/next links that keep the current filters. */
export function Pagination({
  basePath,
  page,
  pageCount,
  total,
  params,
}: {
  basePath: string
  page: number
  pageCount: number
  total: number
  params: Record<string, string | number | boolean | null>
}) {
  if (pageCount <= 1)
    return (
      <p className="text-sm text-muted-foreground">
        {total} {total === 1 ? "result" : "results"}
      </p>
    )
  const href = (target: number) => `${basePath}${queryString({ ...params, page: target })}` as Route
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p className="text-muted-foreground">
        Page {page} of {pageCount} · {total} results
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button asChild variant="outline" size="sm">
            <Link href={href(page - 1)}>
              <ChevronLeftIcon aria-hidden="true" />
              Previous
            </Link>
          </Button>
        ) : null}
        {page < pageCount ? (
          <Button asChild variant="outline" size="sm">
            <Link href={href(page + 1)}>
              Next
              <ChevronRightIcon aria-hidden="true" />
            </Link>
          </Button>
        ) : null}
      </div>
    </nav>
  )
}
