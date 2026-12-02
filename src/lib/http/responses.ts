import "server-only"

import { NextResponse } from "next/server"

import type { ActionErrorCode, ActionResult } from "@/lib/action-result"

/** HTTP status for each error code (docs/API_DOCUMENTATION.md §1). */
const STATUS: Record<ActionErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
}

const NO_STORE = { "Cache-Control": "no-store" }

/** Serialises an ActionResult as the standard `{ ok, data } | { ok, error }` envelope. */
export function jsonResult<T>(result: ActionResult<T>, successStatus = 200): NextResponse {
  if (result.ok) return NextResponse.json(result, { status: successStatus, headers: NO_STORE })
  const status = STATUS[result.error.code]
  return NextResponse.json(result, {
    status,
    headers: status === 429 ? { ...NO_STORE, "Retry-After": "60" } : NO_STORE,
  })
}

export function jsonError(code: ActionErrorCode, message: string): NextResponse {
  return jsonResult({ ok: false, error: { code, message } })
}

/**
 * Reads a JSON body from a same-site API call. Requiring `application/json` means browsers can't send
 * these requests cross-site without a CORS preflight (which we never allow), so they can't be forged.
 */
export async function readJson(request: Request, maxBytes = 16_384): Promise<unknown | undefined> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
    return undefined
  const text = await request.text()
  if (text.length > maxBytes) return undefined
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}
