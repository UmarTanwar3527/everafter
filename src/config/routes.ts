/** Route prefixes that require a signed-in user (optimistic check in proxy.ts; enforced again server-side). */
export const PROTECTED_PREFIXES = ["/dashboard", "/onboarding", "/admin"] as const

/** Sign-in and sign-up pages: signed-in visitors are sent to their dashboard instead. */
export const SIGNED_OUT_ONLY_PATHS = ["/login", "/register"] as const

/** Where signed-in users land after authentication. The dashboard sends new couples to onboarding. */
export const DEFAULT_AFTER_SIGN_IN = "/dashboard"

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))
}

export function isSignedOutOnlyPath(pathname: string): boolean {
  return SIGNED_OUT_ONLY_PATHS.some((path) => pathname === path)
}
