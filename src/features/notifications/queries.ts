import "server-only"

import { createSupabaseServerClient } from "@/lib/supabase/server"

/** The signed-in user's in-app notifications (RLS: recipients only). */

export interface InAppNotification {
  id: string
  type: string
  title: string
  body: string | null
  isRead: boolean
  createdAt: string
}

export async function getNotifications(limit = 50): Promise<InAppNotification[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("notifications")
    .select("id, type, title, body, is_read, created_at")
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) throw new Error(`Could not load notifications (${error.code ?? "unknown"})`)
  return (data ?? []).map((row) => ({
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body ?? null,
    isRead: row.is_read,
    createdAt: row.created_at,
  }))
}

export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = await createSupabaseServerClient()
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("is_read", false)
  if (error) return 0
  return count ?? 0
}
