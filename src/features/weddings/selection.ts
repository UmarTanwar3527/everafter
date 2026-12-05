import "server-only"

import { cookies } from "next/headers"

/**
 * Which wedding the dashboard shows when someone belongs to several (e.g. their own and one they
 * help with as an editor). The cookie is only a preference: getWeddingContextForUser picks from the
 * user's own memberships, so a tampered value can never open someone else's wedding.
 */

export const SELECTED_WEDDING_COOKIE = "everafter_wedding"

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function readSelectedWeddingId(): Promise<string | null> {
  const value = (await cookies()).get(SELECTED_WEDDING_COOKIE)?.value
  return value && UUID_PATTERN.test(value) ? value.toLowerCase() : null
}

/** Server Actions and Route Handlers only (cookies cannot be set while rendering). */
export async function rememberSelectedWedding(weddingId: string): Promise<void> {
  ;(await cookies()).set(SELECTED_WEDDING_COOKIE, weddingId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  })
}
