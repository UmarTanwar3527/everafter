import "server-only"

import { createClient } from "@supabase/supabase-js"

import { getServerEnv } from "@/config/env"
import type { Database } from "@/types/database"

/**
 * Privileged Supabase client using the SECRET key. It BYPASSES Row Level Security.
 *
 * Use only in server code that has already authorised the caller (or that has no user, such as
 * payment webhooks), and only for operations RLS cannot express. Never import from client code —
 * `server-only` turns that into a build error.
 */
export function createSupabaseAdminClient() {
  const env = getServerEnv()
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new Error(
      "Supabase admin client requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY."
    )
  }

  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
