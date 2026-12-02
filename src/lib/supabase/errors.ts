import { fail, type ActionResult } from "@/lib/action-result"

/** The parts of a PostgREST / Postgres error we act on. Never echo `message` to users. */
export interface DbErrorLike {
  code?: string
  message?: string
}

export const PG_ERROR = {
  uniqueViolation: "23505",
  foreignKeyViolation: "23503",
  checkViolation: "23514",
  insufficientPrivilege: "42501",
  invalidParameter: "22023",
  noDataFound: "P0002",
  /** PostgREST: `.single()` matched no rows. */
  noRows: "PGRST116",
} as const

/**
 * Maps database errors to safe, user-facing results. Expected business conflicts should be handled
 * by the caller first (e.g. a slug conflict); this is the fallback for everything else.
 */
export function dbFailure(error: DbErrorLike, operation: string): ActionResult<never> {
  switch (error.code) {
    case PG_ERROR.insufficientPrivilege:
      return fail("FORBIDDEN", "You don't have permission to make that change.")
    case PG_ERROR.noRows:
      return fail("NOT_FOUND", "We couldn't find that. It may have been removed.")
    case PG_ERROR.uniqueViolation:
      return fail("CONFLICT", "That's already taken. Please try something else.")
    case PG_ERROR.checkViolation:
      return fail("VALIDATION_ERROR", "Some details aren't valid. Please check and try again.")
    default:
      // Log the code only — never row data or personal details.
      console.error(`[db] ${operation} failed`, { code: error.code ?? "unknown" })
      return fail(
        "INTERNAL_ERROR",
        "Something went wrong on our side. Please try again in a moment."
      )
  }
}
