"use server"

import { refresh } from "next/cache"

import { authoriseUser } from "@/features/weddings/access"
import { ok, type ActionResult } from "@/lib/action-result"
import { dbFailure } from "@/lib/supabase/errors"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/** Marks every notification of the signed-in user as read (RLS limits it to their own). */
export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  const user = await authoriseUser()
  if (!user.ok) return user
  const { error } = await (
    await createSupabaseServerClient()
  )
    .from("notifications")
    .update({ is_read: true })
    .eq("recipient_id", user.data.id)
    .eq("is_read", false)
  if (error) return dbFailure(error, "mark notifications read")
  refresh()
  return ok(undefined)
}
