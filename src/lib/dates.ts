/**
 * Date formatting for India (en-IN, Asia/Kolkata). Date-only values (e.g. a wedding date stored as
 * "2027-02-20") are formatted in UTC so they never shift by a day.
 */

const dateOnly = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
})

const dateTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
})

const shortDate = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
})

/** "2027-02-20" → "20 February 2027". Returns null for missing or malformed values. */
export function formatWeddingDate(isoDate: string | null | undefined): string | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null
  const date = new Date(`${isoDate}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? null : dateOnly.format(date)
}

/** Timestamp → "2 Dec 2026, 4:30 pm" (India time). */
export function formatDateTime(timestamp: string): string {
  return dateTime.format(new Date(timestamp))
}

/** Timestamp → "2 Dec 2026" (India time). */
export function formatShortDate(timestamp: string): string {
  return shortDate.format(new Date(timestamp))
}

/** True when the timestamp is now or in the past (server rendering; not for cached scopes). */
export function isPast(timestamp: string): boolean {
  return new Date(timestamp).getTime() <= Date.now()
}
