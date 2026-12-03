import "server-only"

import { z } from "zod"

import { DEFAULT_GUEST_FEE_PERCENT, MAX_GUEST_FEE_PERCENT } from "@/features/contributions/fees"

/**
 * Server-side environment configuration.
 *
 * - Validated once (lazily) with Zod and memoised.
 * - Empty strings in .env files are treated as "not set".
 * - Supports Supabase's current key names with the legacy names as fallbacks.
 * - Cross-field rules stop unsafe payment configurations from ever starting.
 */

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value

const optionalString = z.preprocess(emptyToUndefined, z.string().trim().optional())
const optionalUrl = z.preprocess(emptyToUndefined, z.url().optional())
const optionalHttpsUrl = z.preprocess(
  emptyToUndefined,
  z.url({ protocol: /^https$/, error: "Must be an https:// URL" }).optional()
)
const optionalEmail = z.preprocess(emptyToUndefined, z.email().optional())

const booleanFlag = (fallback: boolean) =>
  z.preprocess(
    (value) => emptyToUndefined(value) ?? String(fallback),
    z
      .enum(["true", "false", "1", "0"], { error: 'Must be "true" or "false"' })
      .transform((value) => value === "true" || value === "1")
  )

export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    NEXT_PUBLIC_APP_URL: z.preprocess(emptyToUndefined, z.url().default("http://localhost:3000")),

    NEXT_PUBLIC_SUPABASE_URL: optionalUrl,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: optionalString,
    SUPABASE_SECRET_KEY: optionalString,
    NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: booleanFlag(false),

    /** Derives guests' receipt and reservation link tokens. 32+ random characters; rotating it breaks old links. */
    APP_SECRET: z.preprocess(
      emptyToUndefined,
      z.string().min(32, "APP_SECRET must be at least 32 characters").optional()
    ),
    /** Bearer token Vercel Cron (or any scheduler) sends to /api/cron/*. */
    CRON_SECRET: z.preprocess(
      emptyToUndefined,
      z.string().min(16, "CRON_SECRET must be at least 16 characters").optional()
    ),

    RESEND_API_KEY: optionalString,
    EMAIL_FROM: optionalString,

    PAYMENT_PROVIDER: z.preprocess(
      emptyToUndefined,
      z.enum(["razorpay", "test"]).default("razorpay")
    ),
    PAYMENTS_ENABLED: booleanFlag(false),
    PAYMENTS_LIVE_APPROVED: booleanFlag(false),
    RAZORPAY_KEY_ID: optionalString,
    RAZORPAY_KEY_SECRET: optionalString,
    RAZORPAY_WEBHOOK_SECRET: optionalString,
    /** Convenience fee guests pay on top of their gift, in percent (0–10; 0 = none). See features/contributions/fees.ts. */
    GUEST_FEE_PERCENT: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ error: "GUEST_FEE_PERCENT must be a number, e.g. 2.5" })
        .min(0, "GUEST_FEE_PERCENT can't be negative")
        .max(MAX_GUEST_FEE_PERCENT, `GUEST_FEE_PERCENT can be at most ${MAX_GUEST_FEE_PERCENT}`)
        .default(DEFAULT_GUEST_FEE_PERCENT)
    ),

    NEXT_PUBLIC_POSTHOG_KEY: optionalString,
    NEXT_PUBLIC_POSTHOG_HOST: optionalUrl,
    SENTRY_DSN: optionalUrl,
    NEXT_PUBLIC_SENTRY_DSN: optionalUrl,

    NEXT_PUBLIC_SUPPORT_EMAIL: optionalEmail,
    NEXT_PUBLIC_INSTAGRAM_URL: optionalHttpsUrl,
    NEXT_PUBLIC_FACEBOOK_URL: optionalHttpsUrl,
    NEXT_PUBLIC_PINTEREST_URL: optionalHttpsUrl,
    NEXT_PUBLIC_YOUTUBE_URL: optionalHttpsUrl,
  })
  .superRefine((env, ctx) => {
    const hasSupabaseUrl = Boolean(env.NEXT_PUBLIC_SUPABASE_URL)
    const hasPublishableKey = Boolean(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
    if (hasSupabaseUrl !== hasPublishableKey) {
      ctx.addIssue({
        code: "custom",
        path: [
          hasSupabaseUrl ? "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" : "NEXT_PUBLIC_SUPABASE_URL",
        ],
        message:
          "Supabase needs both NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      })
    }

    // Guest links (receipts, gift reservations) are signed with APP_SECRET. A production server that
    // can serve guests (it has the secret key) must not fall back to the development secret.
    if (env.NODE_ENV === "production" && env.SUPABASE_SECRET_KEY && !env.APP_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["APP_SECRET"],
        message:
          "APP_SECRET is required in production (generate one with: openssl rand -base64 48)",
      })
    }

    if (Boolean(env.RESEND_API_KEY) !== Boolean(env.EMAIL_FROM)) {
      ctx.addIssue({
        code: "custom",
        path: [env.RESEND_API_KEY ? "EMAIL_FROM" : "RESEND_API_KEY"],
        message: "Email needs both RESEND_API_KEY and EMAIL_FROM",
      })
    }

    if (!env.PAYMENTS_ENABLED) return

    if (env.PAYMENT_PROVIDER === "test") {
      ctx.addIssue({
        code: "custom",
        path: ["PAYMENT_PROVIDER"],
        message:
          "PAYMENTS_ENABLED=true cannot be combined with PAYMENT_PROVIDER=test. The test adapter is for simulated, development-only transactions.",
      })
      return
    }

    for (const key of [
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
    ] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `${key} is required when PAYMENTS_ENABLED=true`,
        })
      }
    }

    if (env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") && !env.PAYMENTS_LIVE_APPROVED) {
      ctx.addIssue({
        code: "custom",
        path: ["PAYMENTS_LIVE_APPROVED"],
        message:
          "Live Razorpay keys are configured but PAYMENTS_LIVE_APPROVED is not true. Complete the activation checklist in docs/PAYMENT_FLOW.md first.",
      })
    }
  })

export type ServerEnv = z.infer<typeof serverEnvSchema>

export class EnvValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid environment configuration:\n${issues.map((issue) => `  • ${issue}`).join("\n")}`)
    this.name = "EnvValidationError"
  }
}

type RawEnv = Record<string, string | undefined>

/** Applies legacy Supabase key names as fallbacks for the current ones. */
function withLegacyFallbacks(source: RawEnv): RawEnv {
  return {
    ...source,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || source.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SECRET_KEY: source.SUPABASE_SECRET_KEY || source.SUPABASE_SERVICE_ROLE_KEY,
  }
}

/** Parses an environment object. Exported for tests; application code uses `getServerEnv()`. */
export function parseServerEnv(source: RawEnv): ServerEnv {
  const result = serverEnvSchema.safeParse(withLegacyFallbacks(source))
  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    )
  }
  return result.data
}

let cached: ServerEnv | undefined

export function getServerEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env)
  return cached
}

export type PaymentMode = "disabled" | "simulated" | "razorpay-test" | "razorpay-live"

export interface IntegrationStatus {
  supabase: boolean
  supabaseAdmin: boolean
  email: boolean
  cron: boolean
  payments: PaymentMode
  analytics: boolean
  errorMonitoring: boolean
}

export function getIntegrationStatus(env: ServerEnv = getServerEnv()): IntegrationStatus {
  let payments: PaymentMode = "disabled"
  if (env.PAYMENTS_ENABLED) {
    payments = env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") ? "razorpay-live" : "razorpay-test"
  } else if (env.PAYMENT_PROVIDER === "test" && env.NODE_ENV !== "production") {
    payments = "simulated"
  }

  return {
    supabase: Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
    supabaseAdmin: Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SECRET_KEY),
    email: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
    cron: Boolean(env.CRON_SECRET),
    payments,
    analytics: Boolean(env.NEXT_PUBLIC_POSTHOG_KEY),
    errorMonitoring: Boolean(env.SENTRY_DSN),
  }
}

/** Called once from instrumentation.ts when the server boots. Throws (stopping the server) on invalid config. */
export function validateEnvOnStartup(): void {
  const env = getServerEnv()
  const status = getIntegrationStatus(env)
  const label = (on: boolean) => (on ? "configured" : "not configured")

  console.info(
    [
      "[EverAfter] Environment validated.",
      `  Supabase: ${label(status.supabase)} (server admin: ${label(status.supabaseAdmin)})`,
      `  Email: ${label(status.email)} · Scheduled jobs: ${label(status.cron)}`,
      `  Payments: ${status.payments}`,
      `  Analytics: ${label(status.analytics)} · Error monitoring: ${label(status.errorMonitoring)}`,
    ].join("\n")
  )

  if (env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_APP_URL) {
    console.warn(
      "[EverAfter] NEXT_PUBLIC_APP_URL is not set; canonical URLs and share links fall back to http://localhost:3000."
    )
  }
}
