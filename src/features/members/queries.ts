import "server-only"

import type { InvitableRole } from "@/features/members/schemas"
import { toMemberRole } from "@/features/weddings/mappers"
import type { MemberRole } from "@/features/weddings/types"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Who can manage a wedding, for its members. Runs as the signed-in user: RLS returns members and
 * invitations only for weddings the user belongs to, and never the invitation token hash.
 */

export interface TeamMember {
  id: string
  userId: string
  role: MemberRole
  name: string | null
  email: string | null
  joinedAt: string
}

export interface OpenInvitation {
  id: string
  email: string
  role: InvitableRole
  expiresAt: string
  createdAt: string
  /** Past its expiry but not yet replaced or cancelled. */
  expired: boolean
}

export interface WeddingTeam {
  members: TeamMember[]
  invitations: OpenInvitation[]
}

const ROLE_ORDER: readonly MemberRole[] = ["owner", "partner", "editor"]

export async function getWeddingTeam(
  weddingId: string,
  now: Date = new Date()
): Promise<WeddingTeam> {
  const supabase = await createSupabaseServerClient()
  const [members, invitations] = await Promise.all([
    supabase
      .from("wedding_members")
      .select("id, user_id, role, created_at, profiles(full_name, email)")
      .eq("wedding_id", weddingId),
    supabase
      .from("wedding_invitations")
      .select("id, email, role, expires_at, created_at")
      .eq("wedding_id", weddingId)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
  ])
  if (members.error) throw new Error(`Could not load members (${members.error.code ?? "unknown"})`)
  if (invitations.error) {
    throw new Error(`Could not load invitations (${invitations.error.code ?? "unknown"})`)
  }

  return {
    members: (members.data ?? [])
      .flatMap((row) => {
        const role = toMemberRole(row.role)
        if (!role) return []
        return [
          {
            id: row.id,
            userId: row.user_id,
            role,
            name: row.profiles?.full_name ?? null,
            email: row.profiles?.email ?? null,
            joinedAt: row.created_at,
          },
        ]
      })
      .sort(
        (a, b) =>
          ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) ||
          a.joinedAt.localeCompare(b.joinedAt)
      ),
    invitations: (invitations.data ?? []).flatMap((row) => {
      const role = toMemberRole(row.role)
      if (role !== "partner" && role !== "editor") return []
      return [
        {
          id: row.id,
          email: row.email,
          role,
          expiresAt: row.expires_at,
          createdAt: row.created_at,
          expired: new Date(row.expires_at).getTime() <= now.getTime(),
        },
      ]
    }),
  }
}
