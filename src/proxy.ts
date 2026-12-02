import { NextResponse, type NextRequest } from "next/server"

import { publicEnv } from "@/config/public-env"
import { DEFAULT_AFTER_SIGN_IN, isProtectedPath, isSignedOutOnlyPath } from "@/config/routes"
import { updateSession } from "@/lib/supabase/proxy"

/**
 * Runs before matching requests (Node.js runtime).
 *  1. Keeps the Supabase session cookie fresh.
 *  2. Optimistically redirects signed-out visitors away from protected areas.
 *
 * This is NOT the security boundary: every protected page, Server Action and Route Handler
 * re-checks the user in the Data Access Layer (src/features/auth/session.ts), and Postgres RLS
 * enforces access to data.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl

  if (!publicEnv.supabase) {
    // Without authentication configured, protected areas are unreachable rather than open.
    if (isProtectedPath(pathname)) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    return NextResponse.next()
  }

  const { response, userId } = await updateSession(request, publicEnv.supabase)

  const redirectTo = (url: URL) => {
    const redirect = NextResponse.redirect(url)
    // Carry over any cookie changes (e.g. a refreshed or cleared session).
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
    return redirect
  }

  if (!userId && isProtectedPath(pathname)) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("next", `${pathname}${search}`)
    return redirectTo(loginUrl)
  }

  // Signed-in couples don't need the sign-in or sign-up forms. Visits carrying ?next or ?error came
  // from the Data Access Layer (e.g. a suspended account or a session the Auth server rejected),
  // so they must render the form rather than bounce back — otherwise the two would redirect in a loop.
  const { searchParams } = request.nextUrl
  if (
    userId &&
    isSignedOutOnlyPath(pathname) &&
    !searchParams.has("next") &&
    !searchParams.has("error")
  ) {
    return redirectTo(new URL(DEFAULT_AFTER_SIGN_IN, request.url))
  }

  return response
}

export const config = {
  matcher: [
    // Everything except static assets, image optimisation, metadata files and public images.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sitemap.xml|opengraph-image|twitter-image|images/).*)",
  ],
}
