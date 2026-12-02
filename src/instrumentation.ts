import type { Instrumentation } from "next"

/**
 * Runs once when a Next.js server instance starts.
 * 1. Validates environment configuration so misconfiguration fails fast with a clear message.
 * 2. Starts Sentry error monitoring when SENTRY_DSN is set (errors only; no personal data).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return

  const { validateEnvOnStartup } = await import("@/config/env")
  validateEnvOnStartup()

  const dsn = process.env.SENTRY_DSN?.trim()
  if (dsn) {
    const Sentry = await import("@sentry/nextjs")
    const { scrubEvent } = await import("@/lib/monitoring/scrub")
    Sentry.init({
      dsn,
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0) || 0,
      beforeSend: (event) => scrubEvent(event),
    })
  }
}

/** Reports server-side rendering, Server Action and Route Handler errors to Sentry. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (!process.env.SENTRY_DSN?.trim() || process.env.NEXT_RUNTIME !== "nodejs") return
  const Sentry = await import("@sentry/nextjs")
  Sentry.captureRequestError(error, request, context)
}
