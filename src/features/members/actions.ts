"use server"

import type { Route } from "next"
import { refresh } from "next/cache"
import { z } from "zod"

import { authoriseUser, authoriseWedding } from "@/features/weddings/access"
import { inviteSchema } from "@/features/members/schemas"
import {
  acceptInvitation,
  inviteMember,
  leaveWedding,
  removeMember,
  revokeInvitation,
} from "@/features/members/service"
import { notifyInvitationAccepted, notifyWeddingInvitation } from "@/features/notifications/service"
import { getWeddingMemberships } from "@/features/weddings/queries"
import { rememberSelectedWedding } from "@/features/weddings/selection"
import { fail, ok, validationFailure, type ActionResult } from "@/lib/action-result"
import { analyticsUserId, trackServerEvent } from "@/lib/analytics/server"
import { runAfterResponse } from "@/lib/background"
import { isEmailConfigured } from "@/lib/email/resend"
import { isWithinRateLimit } from "@/lib/security/rate-limit"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Wedding team Server Actions: invite, cancel an invitation, remove someone, leave, accept, and
 * switch between weddings. Each re-validates its input and authorises through the Data Access Layer;
 * the database functions and RLS remain the final authority.
 */

const id = z.uuid()

/** Owner: invite a partner or editor. Returns the link so it can also be shared directly. */
export async function inviteMemberAction(
  input: unknown
): Promise<ActionResult<{ url: string; expiresAt: string; emailed: boolean }>> {
  const parsed = inviteSchema.safeParse(input)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  if (!(await isWithinRateLimit(`invite:${session.data.user.id}`, 20, 3600))) {
    return fail("RATE_LIMITED", "You've sent a lot of invitations. Please try again in an hour.")
  }

  const result = await inviteMember(await createSupabaseServerClient(), session.data, parsed.data)
  if (!result.ok) return result

  const invitationId = result.data.invitationId
  runAfterResponse("invitation email", () => notifyWeddingInvitation(invitationId))
  trackServerEvent("member_invited", analyticsUserId(session.data.user.id), {
    role: parsed.data.role,
  })
  refresh()
  return ok({
    url: result.data.url,
    expiresAt: result.data.expiresAt,
    emailed: isEmailConfigured(),
  })
}

/** Owner: cancel an open invitation (its link stops working). */
export async function revokeInvitationAction(invitationId: unknown): Promise<ActionResult> {
  const parsed = id.safeParse(invitationId)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await revokeInvitation(
    await createSupabaseServerClient(),
    session.data,
    parsed.data
  )
  if (result.ok) refresh()
  return result
}

/** Owner: remove a partner or editor. */
export async function removeMemberAction(memberId: unknown): Promise<ActionResult> {
  const parsed = id.safeParse(memberId)
  if (!parsed.success) return validationFailure(parsed.error)

  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await removeMember(await createSupabaseServerClient(), session.data, parsed.data)
  if (result.ok) refresh()
  return result
}

/** Partner or editor: stop managing this wedding. */
export async function leaveWeddingAction(): Promise<ActionResult<{ next: Route }>> {
  const session = await authoriseWedding()
  if (!session.ok) return session
  const result = await leaveWedding(await createSupabaseServerClient(), session.data)
  if (!result.ok) return result
  refresh()
  return ok({ next: "/dashboard" })
}

/** Invitee, signed in with the invited email: join the wedding and switch the dashboard to it. */
export async function acceptInvitationAction(
  token: unknown
): Promise<ActionResult<{ next: Route }>> {
  const parsed = z.string().max(128).safeParse(token)
  if (!parsed.success) return fail("NOT_FOUND", "This invitation link isn't valid.")

  const user = await authoriseUser()
  if (!user.ok) return user
  const result = await acceptInvitation(await createSupabaseServerClient(), parsed.data)
  if (!result.ok) return result

  await rememberSelectedWedding(result.data.weddingId)
  if (result.data.joined) {
    const invitationId = result.data.invitationId
    runAfterResponse("invitation accepted", () => notifyInvitationAccepted(invitationId))
    trackServerEvent("invitation_accepted", analyticsUserId(user.data.id), {
      role: result.data.role,
    })
  }
  refresh()
  return ok({ next: "/dashboard" })
}

/** Anyone in several weddings: choose which one the dashboard manages. */
export async function switchWeddingAction(weddingId: unknown): Promise<ActionResult> {
  const parsed = id.safeParse(weddingId)
  if (!parsed.success) return validationFailure(parsed.error)

  const user = await authoriseUser()
  if (!user.ok) return user
  const memberships = await getWeddingMemberships(user.data.id)
  if (!memberships.some((membership) => membership.weddingId === parsed.data)) {
    return fail("NOT_FOUND", "You're not part of that wedding page.")
  }
  await rememberSelectedWedding(parsed.data)
  refresh()
  return ok(undefined)
}
