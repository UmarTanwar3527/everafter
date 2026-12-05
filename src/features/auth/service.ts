import "server-only"

import type { SupabaseClient } from "@supabase/supabase-js"

import { publicEnv } from "@/config/public-env"
import { DEFAULT_AFTER_SIGN_IN } from "@/config/routes"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Authentication service boundary.
 *
 * With Supabase configured, operations run against Supabase Auth as the current request's user.
 * Without it, every operation reports — truthfully — that accounts are not available yet.
 *
 * Responses are enumeration-safe: registering an existing email and requesting a reset for an
 * unknown email look exactly like success, and failed sign-ins use one generic message.
 */

export interface AuthService {
  /**
   * `signedIn` is true when the account is usable immediately (Supabase "Confirm email" is off) — the
   * session cookie is already set. Otherwise the user must open the emailed confirmation link first.
   */
  register(input: {
    fullName: string
    email: string
    password: string
    /** Sanitised same-site path to continue to after confirming the email. */
    next?: string
  }): Promise<ActionResult<{ signedIn: boolean; userId: string | null }>>
  signIn(input: { email: string; password: string }): Promise<ActionResult>
  requestPasswordReset(input: { email: string }): Promise<ActionResult>
  resendVerification(input: { email: string }): Promise<ActionResult>
  updatePassword(input: { password: string }): Promise<ActionResult>
  signOut(): Promise<ActionResult>
  /** Starts Google sign-in; returns the provider URL to send the browser to. */
  startGoogleSignIn(input: { next: string }): Promise<ActionResult<{ url: string }>>
}

export const ACCOUNTS_NOT_OPEN =
  "Accounts aren't open yet — we're connecting our secure sign-in service. Please check back soon."

const unavailableAuthService: AuthService = {
  register: async () => fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN),
  signIn: async () => fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN),
  requestPasswordReset: async () => fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN),
  resendVerification: async () => fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN),
  updatePassword: async () => fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN),
  signOut: async () => ok(undefined),
  startGoogleSignIn: async () => fail("SERVICE_UNAVAILABLE", ACCOUNTS_NOT_OPEN),
}

type AuthClient = Pick<
  SupabaseClient["auth"],
  | "signUp"
  | "signInWithPassword"
  | "resetPasswordForEmail"
  | "resend"
  | "updateUser"
  | "signOut"
  | "signInWithOAuth"
>

interface AuthErrorLike {
  code?: string
  status?: number
  message?: string
}

const GENERIC_FAILURE = "Something went wrong on our side. Please try again in a moment."

/** Maps Supabase Auth errors to safe, user-facing results. Never echoes raw provider messages. */
export function mapAuthError(error: AuthErrorLike, operation: string): ActionResult<never> {
  switch (error.code) {
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return fail("RATE_LIMITED", "Too many attempts. Please wait a few minutes and try again.")
    case "weak_password":
      return fail("VALIDATION_ERROR", "Please choose a stronger password.", {
        password: [
          "This password is too weak or has appeared in a data breach. Please choose another.",
        ],
      })
    case "same_password":
      return fail("VALIDATION_ERROR", "Please choose a new password.", {
        password: ["Choose a password you haven't used before."],
      })
    case "email_address_invalid":
      return fail("VALIDATION_ERROR", "Please check your email address.", {
        email: ["Please enter a valid email address"],
      })
    case "invalid_credentials":
      return fail("UNAUTHENTICATED", "Email or password is incorrect.")
    case "email_not_confirmed":
      return fail(
        "FORBIDDEN",
        "Please confirm your email address first — check your inbox for the verification link."
      )
    case "user_banned":
      return fail("FORBIDDEN", "This account can't sign in at the moment. Please contact support.")
    case "session_not_found":
    case "session_expired":
    case "refresh_token_not_found":
    case "reauthentication_needed":
      return fail("UNAUTHENTICATED", "Your link has expired. Please request a new one.")
    case "signup_disabled":
    case "email_provider_disabled":
      return fail(
        "SERVICE_UNAVAILABLE",
        "New accounts are temporarily unavailable. Please try again later."
      )
    default:
      // Log the code only — never emails, passwords or tokens.
      console.error(`[auth] ${operation} failed`, {
        code: error.code ?? "unknown",
        status: error.status,
      })
      return fail("INTERNAL_ERROR", GENERIC_FAILURE)
  }
}

/** Supabase implementation. `getAuth` is injected so the mapping logic can be unit-tested. */
export function createSupabaseAuthService(
  getAuth: () => Promise<AuthClient>,
  appUrl: string
): AuthService {
  const link = (path: string) => new URL(path, appUrl).toString()

  return {
    async register({ fullName, email, password, next = DEFAULT_AFTER_SIGN_IN }) {
      const auth = await getAuth()
      const { data, error } = await auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: link(`/auth/confirm?next=${encodeURIComponent(next)}`),
        },
      })
      // An existing email must look like success (no account enumeration); Supabase also obfuscates this.
      if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
        return mapAuthError(error, "register")
      }
      const session = error ? null : (data?.session ?? null)
      return ok({ signedIn: Boolean(session), userId: session ? (data?.user?.id ?? null) : null })
    },

    async signIn({ email, password }) {
      const auth = await getAuth()
      const { error } = await auth.signInWithPassword({ email, password })
      return error ? mapAuthError(error, "signIn") : ok(undefined)
    },

    async requestPasswordReset({ email }) {
      const auth = await getAuth()
      const { error } = await auth.resetPasswordForEmail(email, {
        redirectTo: link("/auth/confirm?next=/reset-password"),
      })
      // Only rate limiting is surfaced; anything else looks like success to avoid revealing accounts.
      if (
        error?.code === "over_email_send_rate_limit" ||
        error?.code === "over_request_rate_limit"
      ) {
        return mapAuthError(error, "requestPasswordReset")
      }
      if (error)
        console.error("[auth] requestPasswordReset failed", { code: error.code ?? "unknown" })
      return ok(undefined)
    },

    async resendVerification({ email }) {
      const auth = await getAuth()
      const { error } = await auth.resend({
        type: "signup",
        email,
        options: { emailRedirectTo: link(`/auth/confirm?next=${DEFAULT_AFTER_SIGN_IN}`) },
      })
      if (
        error?.code === "over_email_send_rate_limit" ||
        error?.code === "over_request_rate_limit"
      ) {
        return mapAuthError(error, "resendVerification")
      }
      if (error)
        console.error("[auth] resendVerification failed", { code: error.code ?? "unknown" })
      return ok(undefined)
    },

    async updatePassword({ password }) {
      const auth = await getAuth()
      const { error } = await auth.updateUser({ password })
      return error ? mapAuthError(error, "updatePassword") : ok(undefined)
    },

    async signOut() {
      const auth = await getAuth()
      const { error } = await auth.signOut()
      return error ? mapAuthError(error, "signOut") : ok(undefined)
    },

    async startGoogleSignIn({ next }) {
      const auth = await getAuth()
      // The PKCE verifier is stored in a cookie by the server client; /auth/callback completes the exchange.
      const { data, error } = await auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: link(`/auth/callback?next=${encodeURIComponent(next)}`),
          skipBrowserRedirect: true,
        },
      })
      if (error) return mapAuthError(error, "startGoogleSignIn")
      if (!data.url?.startsWith("https://")) return fail("INTERNAL_ERROR", GENERIC_FAILURE)
      return ok({ url: data.url })
    },
  }
}

export function getAuthService(): AuthService {
  if (!isSupabaseConfigured()) return unavailableAuthService
  return createSupabaseAuthService(
    async () => (await createSupabaseServerClient()).auth,
    publicEnv.appUrl
  )
}
