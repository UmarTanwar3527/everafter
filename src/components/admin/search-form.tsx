import type { Route } from "next"
import Link from "next/link"
import { SearchIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"

export interface SearchFilter {
  name: string
  label: string
  value: string | null
  options: readonly { value: string; label: string }[]
}

/** A plain GET form: filters live in the URL, results render on the server, no JavaScript needed. */
export function SearchForm({
  action,
  query,
  placeholder,
  queryLabel = "Search",
  filters = [],
  checkbox,
}: {
  action: Route
  query: string
  placeholder: string
  queryLabel?: string
  filters?: SearchFilter[]
  checkbox?: { name: string; label: string; checked: boolean }
}) {
  return (
    <form
      method="get"
      action={action}
      role="search"
      className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-end"
    >
      <div className="grid gap-1.5">
        <Label htmlFor="admin-q">{queryLabel}</Label>
        <Input id="admin-q" name="q" defaultValue={query} placeholder={placeholder} type="search" />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {filters.map((filter) => (
          <div key={filter.name} className="grid gap-1.5">
            <Label htmlFor={`admin-${filter.name}`}>{filter.label}</Label>
            <NativeSelect
              id={`admin-${filter.name}`}
              name={filter.name}
              defaultValue={filter.value ?? ""}
            >
              <option value="">All</option>
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </NativeSelect>
          </div>
        ))}
        {checkbox ? (
          <label className="flex h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              name={checkbox.name}
              value="1"
              defaultChecked={checkbox.checked}
              className="size-4 accent-[var(--primary)]"
            />
            {checkbox.label}
          </label>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button type="submit">
          <SearchIcon aria-hidden="true" />
          Search
        </Button>
        <Button asChild variant="ghost">
          <Link href={action}>Clear</Link>
        </Button>
      </div>
    </form>
  )
}
