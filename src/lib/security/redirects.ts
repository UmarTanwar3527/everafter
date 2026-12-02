/**
 * Returns a same-site relative path that is safe to redirect to, or `fallback`.
 * Prevents open redirects through `?next=` parameters (e.g. "//evil.com", "/\\evil.com",
 * "https://evil.com", "javascript:…").
 */
export function safeRedirectPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return fallback
  // Must be a single-slash relative path; reject protocol-relative and backslash tricks.
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback
  // Control characters (including tab/newline) can be stripped by browsers into "//".
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback

  try {
    const base = "https://everafter.invalid"
    const url = new URL(value, base)
    if (url.origin !== base) return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}
