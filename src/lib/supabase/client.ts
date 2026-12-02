import { createBrowserClient } from "@supabase/ssr"

import { getSupabaseConfig } from "@/lib/supabase/config"
import type { Database } from "@/types/database"

/**
 * Supabase client for Client Components (e.g. direct-to-storage uploads, Realtime).
 * Uses only the publishable key; the user's session cookie determines what RLS allows.
 */
export function createSupabaseBrowserClient() {
  const { url, publishableKey } = getSupabaseConfig()
  return createBrowserClient<Database>(url, publishableKey)
}
