import type { z } from "zod"

/** Error codes shared by Server Actions and Route Handlers (docs/API_DOCUMENTATION.md §1). */
export type ActionErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "INTERNAL_ERROR"

export interface ActionError {
  code: ActionErrorCode
  message: string
  fields?: Record<string, string[]>
}

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: ActionError }

export function ok<T>(data: T): ActionResult<T> {
  return { ok: true, data }
}

export function fail(
  code: ActionErrorCode,
  message: string,
  fields?: Record<string, string[]>
): ActionResult<never> {
  return { ok: false, error: { code, message, ...(fields ? { fields } : {}) } }
}

export function validationFailure(error: z.ZodError): ActionResult<never> {
  const fields: Record<string, string[]> = {}
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form"
    ;(fields[key] ??= []).push(issue.message)
  }
  return fail("VALIDATION_ERROR", "Please check the highlighted fields.", fields)
}
