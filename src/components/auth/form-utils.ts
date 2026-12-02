import type { FieldValues, Path, UseFormSetError } from "react-hook-form"

/** Maps server-side validation errors onto React Hook Form fields so they appear inline. */
export function applyServerFieldErrors<T extends FieldValues>(
  setError: UseFormSetError<T>,
  fields: Record<string, string[]> | undefined,
  knownFields: readonly Path<T>[]
): void {
  if (!fields) return
  for (const name of knownFields) {
    const message = fields[name]?.[0]
    if (message) setError(name, { type: "server", message })
  }
}
