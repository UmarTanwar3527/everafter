/**
 * Supabase's generated RPC types mark every argument as a required non-null value, but several of our
 * SQL functions accept NULL for optional inputs (a guest message, an event id). Omitting the key is not
 * an option: PostgREST would look for a function signature without that parameter and fail. This passes
 * an explicit NULL while keeping the call site typed.
 */
export function sqlNullable<T>(value: T | null | undefined): T {
  return (value ?? null) as T
}
