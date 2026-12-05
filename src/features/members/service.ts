import "server-only"

import { randomUUID } from "node:crypto"
import type { Route } from "next"

import { publicEnv } from "@/config/public-env"
import type { InvitableRole, InviteValues } from "@/features/members/schemas"
import { toMemberRole } from "@/features/weddings/mappers"
import type { Db } from "@/features/weddings/service"
import type { MemberRole, WeddingContext } from "@/features/weddings/types"
import { fail, ok, type ActionResult } from "@/lib/action-result"
import { deriveGuestToken, hashToken, isWellFormedToken } from "@/lib/security/tokens"
import { dbFailure } from "@/lib/supabase/errors"

/**
 * Inviting people to help manage a wedding, and managing who has access. Every function receives
 * the user-scoped Supabase client: the database functions check ownership and the invited email,
 * and RLS decides which memberships can be removed. The checks here only give clearer messages.
 */

type Session = Pick<WeddingContext, "wedding" | "role"> & { user: { id: string } }

const ONLY_OWNER = fail(
  "FORBIDDEN",
  "Only the person who created this wedding page can invite or remove people."
)

export function invitationPath(token: string): Route {
  return `/invite/${token}` as Route
}

/** The invitee's link. The token is derived from the id; the database stores only its hash. */
export function invitationUrl(invitationId: string): string {
  return new URL(
    invitationPath(deriveGuestToken("invitation", invitationId)),
    publicEnv.appUrl
  ).toString()
}

const CREATE_OUTCOMES: Record<string, ActionResult<never>> = {
  not_allowed: ONLY_OWNER,
  already_member: fail("CONFLICT", "That person can already manage this wedding page.", {
    email: ["They're already part of this wedding page."],
  }),
  limit_reached: fail(
    "CONFLICT",
    "A wedding page can have up to 10 people, including open invitations. Remove someone or cancel an invitation first."
  ),
}

export async function inviteMember(
  db: Db,
  session: Session,
  values: InviteValues,
  { newId = randomUUID }: { newId?: () => string } = {}
): Promise<ActionResult<{ invitationId: string; url: string; expiresAt: string }>> {
  if (session.role !== "owner") return ONLY_OWNER

  const invitationId = newId()
  const { data, error } = await db
    .rpc("create_wedding_invitation", {
      p_invitation_id: invitationId,
      p_wedding_id: session.wedding.id,
      p_email: values.email,
      p_role: values.role,
      p_token_hash: hashToken(deriveGuestToken("invitation", invitationId)),
    })
    .maybeSingle()
  if (error) return dbFailure(error, "create invitation")
  if (!data) return fail("INTERNAL_ERROR", "We couldn't create the invitation. Please try again.")
  if (data.outcome !== "created") {
    return CREATE_OUTCOMES[data.outcome] ?? fail("INTERNAL_ERROR", "Please try again.")
  }
  return ok({ invitationId, url: invitationUrl(invitationId), expiresAt: data.expires_at })
}

export async function revokeInvitation(
  db: Db,
  session: Session,
  invitationId: string
): Promise<ActionResult> {
  if (session.role !== "owner") return ONLY_OWNER
  const { data, error } = await db.rpc("revoke_wedding_invitation", {
    p_invitation_id: invitationId,
  })
  if (error) return dbFailure(error, "revoke invitation")
  if (data === "applied") return ok(undefined)
  if (data === "not_allowed") {
    return fail("CONFLICT", "That invitation has already been accepted or cancelled.")
  }
  return fail("NOT_FOUND", "We couldn't find that invitation. Please refresh.")
}

/** The owner removes a partner or editor. The owner's own membership can never be removed (RLS). */
export async function removeMember(
  db: Db,
  session: Session,
  memberId: string
): Promise<ActionResult> {
  if (session.role !== "owner") return ONLY_OWNER
  const { data, error } = await db
    .from("wedding_members")
    .delete()
    .eq("id", memberId)
    .eq("wedding_id", session.wedding.id)
    .neq("role", "owner")
    .select("id")
  if (error) return dbFailure(error, "remove member")
  if (!data?.length) return fail("NOT_FOUND", "We couldn't find that person. Please refresh.")
  return ok(undefined)
}

/** A partner or editor stops managing this wedding. */
export async function leaveWedding(db: Db, session: Session): Promise<ActionResult> {
  if (session.role === "owner") {
    return fail(
      "FORBIDDEN",
      "You created this wedding page, so you can't leave it. Contact support if you need to hand it over."
    )
  }
  const { data, error } = await db
    .from("wedding_members")
    .delete()
    .eq("wedding_id", session.wedding.id)
    .eq("user_id", session.user.id)
    .select("id")
  if (error) return dbFailure(error, "leave wedding")
  if (!data?.length) return fail("NOT_FOUND", "You're no longer part of this wedding page.")
  return ok(undefined)
}

// --- The invitee ----------------------------------------------------------------------------------

export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired"

export interface InvitationView {
  id: string
  weddingId: string
  email: string
  role: InvitableRole
  status: InvitationStatus
  expiresAt: string
  partnerOneName: string
  partnerTwoName: string
  inviterName: string | null
}

const STATUSES: readonly InvitationStatus[] = ["pending", "accepted", "revoked", "expired"]

/** What the link holder may see, or null for an unknown or malformed link. */
export async function getInvitation(db: Db, token: string): Promise<InvitationView | null> {
  if (!isWellFormedToken(token)) return null
  const { data, error } = await db
    .rpc("get_wedding_invitation", { p_token_hash: hashToken(token) })
    .maybeSingle()
  if (error) {
    console.error("[members] could not load invitation", { code: error.code ?? "unknown" })
    return null
  }
  const role = data ? toMemberRole(data.role) : null
  if (!data || !role || role === "owner") return null
  return {
    id: data.id,
    weddingId: data.wedding_id,
    email: data.email,
    role,
    status: (STATUSES as readonly string[]).includes(data.status)
      ? (data.status as InvitationStatus)
      : "revoked",
    expiresAt: data.expires_at,
    partnerOneName: data.partner_one_name,
    partnerTwoName: data.partner_two_name,
    inviterName: data.inviter_name ?? null,
  }
}

const ACCEPT_OUTCOMES: Record<string, ActionResult<never>> = {
  not_found: fail("NOT_FOUND", "This invitation link isn't valid. Please ask for a new one."),
  expired: fail("CONFLICT", "This invitation has expired. Please ask for a new one."),
  revoked: fail("CONFLICT", "This invitation was cancelled. Please ask for a new one."),
  used: fail("CONFLICT", "This invitation has already been accepted by someone else."),
  wrong_account: fail(
    "FORBIDDEN",
    "This invitation was sent to a different email address. Sign in with that email to accept it."
  ),
  not_allowed: fail("FORBIDDEN", "Please sign in with an active account to accept."),
}

export async function acceptInvitation(
  db: Db,
  token: string
): Promise<
  ActionResult<{ weddingId: string; role: MemberRole; invitationId: string; joined: boolean }>
> {
  if (!isWellFormedToken(token)) return ACCEPT_OUTCOMES.not_found
  const { data, error } = await db
    .rpc("accept_wedding_invitation", { p_token_hash: hashToken(token) })
    .maybeSingle()
  if (error) return dbFailure(error, "accept invitation")
  if (!data) return fail("INTERNAL_ERROR", "We couldn't accept the invitation. Please try again.")
  if (data.outcome === "accepted" || data.outcome === "already_member") {
    const role = toMemberRole(data.role)
    if (!role) return fail("INTERNAL_ERROR", "Please try again.")
    return ok({
      weddingId: data.wedding_id,
      role,
      invitationId: data.invitation_id,
      joined: data.outcome === "accepted",
    })
  }
  return ACCEPT_OUTCOMES[data.outcome] ?? fail("INTERNAL_ERROR", "Please try again.")
}
