/**
 * Runs once when a Next.js server instance starts.
 * Validates environment configuration so misconfiguration fails fast with a clear message
 * instead of surfacing later as a confusing runtime error. (Sentry is registered here in Phase 8.)
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return

  const { validateEnvOnStartup } = await import("@/config/env")
  validateEnvOnStartup()
}
