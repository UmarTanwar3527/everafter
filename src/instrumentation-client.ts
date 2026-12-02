/**
 * Browser error monitoring. Sentry is downloaded only when NEXT_PUBLIC_SENTRY_DSN is set, so guests
 * load no monitoring code otherwise. Errors only, no session replay, no personal data.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

if (dsn) {
  void Promise.all([import("@sentry/nextjs"), import("@/lib/monitoring/scrub")])
    .then(([Sentry, { scrubEvent }]) => {
      Sentry.init({
        dsn,
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          httpBodies: [],
          urlQueryParams: false,
        },
        tracesSampleRate: 0,
        beforeSend: (event) => scrubEvent(event),
      })
    })
    .catch(() => undefined)
}
