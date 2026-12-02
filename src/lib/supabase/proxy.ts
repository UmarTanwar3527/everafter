import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

import type { Database } from "@/types/database"

/**
 * Refreshes the Supabase session cookie for this request and reports whether a user is signed in.
 *
 * `getClaims()` validates the access token (refreshing it when needed) — unlike `getSession()`,
 * whose cookie contents must not be trusted. The response returned here MUST be the one sent to the
 * browser, otherwise refreshed cookies are lost and the session ends unexpectedly.
 */
export async function updateSession(
  request: NextRequest,
  config: { url: string; publishableKey: string }
): Promise<{ response: NextResponse; userId: string | null }> {
  let response = NextResponse.next({ request })

  const supabase = createServerClient<Database>(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet)
          response.cookies.set(name, value, options)
        // Responses that set auth cookies must never be cached by a CDN (would leak sessions between users).
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
      },
    },
  })

  // Do not run code between creating the client and getClaims(): it can cause hard-to-debug logouts.
  const { data } = await supabase.auth.getClaims()
  const userId = typeof data?.claims?.sub === "string" ? data.claims.sub : null

  return { response, userId }
}
