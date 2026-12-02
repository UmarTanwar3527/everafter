import { z } from "zod"

/**
 * Browser-safe configuration. Only NEXT_PUBLIC_* variables, referenced literally so Next.js can inline them.
 * Invalid optional values are dropped here (and reported by the server's startup validation).
 */

const httpsUrl = z.url({ protocol: /^https$/ })

function optional<T>(schema: z.ZodType<T>, value: string | undefined): T | undefined {
  if (!value || value.trim() === "") return undefined
  const result = schema.safeParse(value.trim())
  return result.success ? result.data : undefined
}

const supabaseUrl = optional(z.url(), process.env.NEXT_PUBLIC_SUPABASE_URL)
// Current key name first; the legacy anon key is accepted as a fallback.
const supabasePublishableKey =
  optional(z.string().min(1), process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ??
  optional(z.string().min(1), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

export const publicEnv = {
  appUrl: optional(z.url(), process.env.NEXT_PUBLIC_APP_URL) ?? "http://localhost:3000",
  /** Both values are browser-safe: data access is governed by RLS, not by hiding these. */
  supabase:
    supabaseUrl && supabasePublishableKey
      ? { url: supabaseUrl, publishableKey: supabasePublishableKey }
      : null,
  supportEmail: optional(z.email(), process.env.NEXT_PUBLIC_SUPPORT_EMAIL),
  social: {
    instagram: optional(httpsUrl, process.env.NEXT_PUBLIC_INSTAGRAM_URL),
    facebook: optional(httpsUrl, process.env.NEXT_PUBLIC_FACEBOOK_URL),
    pinterest: optional(httpsUrl, process.env.NEXT_PUBLIC_PINTEREST_URL),
    youtube: optional(httpsUrl, process.env.NEXT_PUBLIC_YOUTUBE_URL),
  },
} as const
