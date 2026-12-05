/** Safe readers for URL search parameters (admin filters, pagination). */

export type SearchParams = Record<string, string | string[] | undefined>

export function textParam(params: SearchParams, key: string, max = 200): string {
  const value = params[key]
  const first = Array.isArray(value) ? value[0] : value
  return (first ?? "").trim().slice(0, max)
}

export function pageParam(params: SearchParams, key = "page"): number {
  const value = Number.parseInt(textParam(params, key, 6), 10)
  return Number.isFinite(value) && value > 0 ? Math.min(value, 10_000) : 1
}

export function oneOf<T extends string>(
  params: SearchParams,
  key: string,
  options: readonly T[]
): T | null {
  const value = textParam(params, key, 40)
  return (options as readonly string[]).includes(value) ? (value as T) : null
}

export function flagParam(params: SearchParams, key: string): boolean {
  return textParam(params, key, 5) === "1"
}

/** Builds a query string from the given values, dropping empty ones. */
export function queryString(
  values: Record<string, string | number | boolean | null | undefined>
): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined || value === "" || value === false) continue
    search.set(key, value === true ? "1" : String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ""
}

/**
 * A case-insensitive "contains" pattern for PostgREST's `ilike`, with the user's text matched
 * literally: LIKE wildcards (`%`, `_`) and the escape character are escaped. PostgREST also treats
 * `*` as a wildcard, so a literal `*` becomes `_` (any one character) — harmless for searching.
 */
export function containsPattern(value: string): string {
  const literal = value.replace(/[\\%_]/g, (character) => `\\${character}`).replaceAll("*", "_")
  return `%${literal}%`
}
