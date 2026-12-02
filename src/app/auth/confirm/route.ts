import type { NextRequest } from "next/server"

import { handleAuthRedirect } from "@/features/auth/confirm-handler"

/** Email confirmation / recovery links. */
export async function GET(request: NextRequest) {
  return handleAuthRedirect(request)
}
