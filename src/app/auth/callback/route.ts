import type { NextRequest } from "next/server"

import { handleAuthRedirect } from "@/features/auth/confirm-handler"

/** OAuth and PKCE redirects (e.g. Google sign-in once enabled). */
export async function GET(request: NextRequest) {
  return handleAuthRedirect(request)
}
