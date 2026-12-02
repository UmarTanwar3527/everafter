/** Route prefixes that require a signed-in user (optimistic check in proxy.ts; enforced again server-side). */
export const PROTECTED_PREFIXES = ["/dashboard", "/admin"] as const

/** Where signed-in users land after authentication. Becomes "/dashboard" when the dashboard ships (Phase 3). */
export const DEFAULT_AFTER_SIGN_IN = "/"

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}
