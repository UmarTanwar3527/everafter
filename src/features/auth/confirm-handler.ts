import "server-only"

import type { EmailOtpType } from "@supabase/supabase-js"
import { NextResponse, type NextRequest } from "next/server"

import { DEFAULT_AFTER_SIGN_IN } from "@/config/routes"
import { notifyWelcome } from "@/features/notifications/service"
import { analyticsUserId, trackServerEvent } from "@/lib/analytics/server"
import { runAfterResponse } from "@/lib/background"
import { safeRedirectPath } from "@/lib/security/redirects"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

const EMAIL_OTP_TYPES: ReadonlySet<string> = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
])

/**
 * Completes an emailed auth link (sign-up confirmation, password recovery, email change) or an
 * OAuth/PKCE redirect, establishes the session cookie, then continues to a sanitised `next` path.
 *
 * Supports both link styles:
 *   ?token_hash=…&type=…   — recommended email templates (work across devices)
 *   ?code=…                — Supabase default templates and OAuth (PKCE; same browser only)
 */
export async function handleAuthRedirect(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl
  const loginWith = (error: string) =>
    NextResponse.redirect(new URL(`/login?error=${error}`, request.url))

  if (!isSupabaseConfigured()) return loginWith("auth_unavailable")

  const next = safeRedirectPath(searchParams.get("next"), DEFAULT_AFTER_SIGN_IN)
  const tokenHash = searchParams.get("token_hash")
  const type = searchParams.get("type")
  const code = searchParams.get("code")

  const supabase = await createSupabaseServerClient()
  let failed = true
  let userId: string | null = null

  if (tokenHash && type && EMAIL_OTP_TYPES.has(type)) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType,
    })
    failed = Boolean(error)
    userId = data.user?.id ?? null
  } else if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    failed = Boolean(error)
    userId = data.user?.id ?? null
  }

  if (failed) return loginWith("link_invalid")

  // First confirmation (or first Google sign-in): welcome email, once per account (de-duplicated).
  if (userId && type !== "recovery" && type !== "email_change") {
    const id = userId
    runAfterResponse("welcome email", () => notifyWelcome(id))
    if (type === "signup" || type === "email") {
      trackServerEvent("signup_completed", analyticsUserId(id))
    }
  }

  // Recovery links must land on the reset form, whatever `next` says.
  const destination = type === "recovery" ? "/reset-password" : next
  return NextResponse.redirect(new URL(destination, request.url))
}
