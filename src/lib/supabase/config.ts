import { publicEnv } from "@/config/public-env"

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see docs/DEPLOYMENT.md)."
    )
    this.name = "SupabaseNotConfiguredError"
  }
}

export function isSupabaseConfigured(): boolean {
  return publicEnv.supabase !== null
}

export function getSupabaseConfig() {
  if (!publicEnv.supabase) throw new SupabaseNotConfiguredError()
  return publicEnv.supabase
}
