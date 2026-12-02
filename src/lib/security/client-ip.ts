import "server-only"

/**
 * Best-effort client IP for rate limiting (never stored in clear text — rate-limit keys are hashed).
 * On Vercel, `x-forwarded-for` is set by the platform and its first entry is the client. Behind another
 * proxy, make sure it overwrites (not appends to) client-supplied values (docs/DEPLOYMENT.md).
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  const candidate = forwarded || headers.get("x-real-ip")?.trim() || ""
  // Keep only characters that can appear in IPv4/IPv6 addresses.
  const cleaned = candidate.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 45)
  return cleaned || "unknown"
}
