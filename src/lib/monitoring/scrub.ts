/**
 * Removes secrets from URLs before they reach error monitoring: guests' receipt tokens
 * (?token=…) and reservation links (/reservation/<token>), plus any email-looking text.
 */
export function scrubUrl(value: string): string {
  return value
    .replace(/([?&]token=)[^&#\s]*/gi, "$1[redacted]")
    .replace(/(\/reservation\/)[A-Za-z0-9_-]{20,}/g, "$1[redacted]")
    .replace(/(\/reservations\/)[A-Za-z0-9_-]{20,}/g, "$1[redacted]")
    .replace(/[^\s@/?&=]+@[^\s@/?&=]+\.[A-Za-z]{2,}/g, "[email]")
}

interface ScrubbableEvent {
  request?: {
    url?: string
    query_string?: unknown
    cookies?: unknown
    headers?: Record<string, string>
    data?: unknown
  }
  breadcrumbs?: { data?: { url?: string } & Record<string, unknown>; message?: string }[]
  user?: unknown
}

/** Sentry `beforeSend`: keep the error, drop personal data and secret links. */
export function scrubEvent<T extends ScrubbableEvent>(event: T): T {
  if (event.request) {
    if (event.request.url) event.request.url = scrubUrl(event.request.url)
    delete event.request.query_string
    delete event.request.cookies
    delete event.request.data
    if (event.request.headers) {
      for (const name of Object.keys(event.request.headers)) {
        if (/cookie|authorization|signature|x-forwarded-for|x-real-ip/i.test(name))
          delete event.request.headers[name]
      }
    }
  }
  for (const crumb of event.breadcrumbs ?? []) {
    if (crumb.data?.url) crumb.data.url = scrubUrl(crumb.data.url)
    if (crumb.message) crumb.message = scrubUrl(crumb.message)
  }
  delete event.user
  return event
}
