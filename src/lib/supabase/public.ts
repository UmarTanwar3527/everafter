import "server-only"

import { createClient } from "@supabase/supabase-js"

import { getSupabaseConfig } from "@/lib/supabase/config"
import type { Database } from "@/types/database"

/**
 * Anonymous Supabase client for guest-facing reads (public wedding pages). It never reads cookies,
 * so it carries no user identity: it can only call the public, security-definer read API
 * (get_public_wedding, get_public_wishlist) and read active categories.
 */
export function createSupabasePublicClient() {
  const { url, publishableKey } = getSupabaseConfig()
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
