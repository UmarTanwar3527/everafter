// @vitest-environment node
import { describe, expect, it } from "vitest"

import { createFakeDb, USER_ID, WEDDING_ID } from "../helpers/fake-supabase"
import { inviteSchema } from "@/features/members/schemas"
import {
  acceptInvitation,
  getInvitation,
  invitationUrl,
  inviteMember,
  leaveWedding,
  removeMember,
  revokeInvitation,
} from "@/features/members/service"
import type { Db } from "@/features/weddings/service"
import { deriveGuestToken, hashToken } from "@/lib/security/tokens"

const INVITATION_ID = "e0000000-0000-4000-8000-000000000001"
const MEMBER_ID = "f0000000-0000-4000-8000-000000000001"

const session = (role: "owner" | "partner" | "editor") =>
  ({ wedding: { id: WEDDING_ID }, role, user: { id: USER_ID } }) as Parameters<
    typeof inviteMember
  >[1]

const values = { email: "meera@example.com", role: "partner" as const }
const asDb = (db: unknown) => db as Db

describe("invite form validation", () => {
  it("normalises the email and accepts only partner or editor", () => {
    expect(inviteSchema.parse({ email: "  Meera@Example.COM ", role: "editor" })).toEqual({
      email: "meera@example.com",
      role: "editor",
    })
    expect(inviteSchema.safeParse({ email: "meera@example.com", role: "owner" }).success).toBe(
      false
    )
    expect(inviteSchema.safeParse({ email: "not-an-email", role: "partner" }).success).toBe(false)
  })
})

describe("inviting", () => {
  it("creates the invitation with a hash of a link token derived from its id", async () => {
    const fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "created",
          invitation_id: INVITATION_ID,
          expires_at: "2026-12-12T00:00:00Z",
        },
      }),
    })
    const result = await inviteMember(asDb(fake.db), session("owner"), values, {
      newId: () => INVITATION_ID,
    })

    expect(fake.rpcCalls).toEqual([
      {
        name: "create_wedding_invitation",
        args: {
          p_invitation_id: INVITATION_ID,
          p_wedding_id: WEDDING_ID,
          p_email: "meera@example.com",
          p_role: "partner",
          p_token_hash: hashToken(deriveGuestToken("invitation", INVITATION_ID)),
        },
      },
    ])
    expect(result).toEqual({
      ok: true,
      data: {
        invitationId: INVITATION_ID,
        url: invitationUrl(INVITATION_ID),
        expiresAt: "2026-12-12T00:00:00Z",
      },
    })
    expect(invitationUrl(INVITATION_ID)).toMatch(/\/invite\/[A-Za-z0-9_-]{43}$/)
  })

  it("lets only the owner invite, without touching the database otherwise", async () => {
    const fake = createFakeDb()
    for (const role of ["partner", "editor"] as const) {
      const result = await inviteMember(asDb(fake.db), session(role), values)
      expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
    }
    expect(fake.rpcCalls).toHaveLength(0)
  })

  it.each([
    ["already_member", "CONFLICT", "email"],
    ["limit_reached", "CONFLICT", undefined],
    ["not_allowed", "FORBIDDEN", undefined],
  ])("explains the %s outcome", async (outcome, code, field) => {
    const fake = createFakeDb({ rpc: () => ({ data: { outcome } }) })
    const result = await inviteMember(asDb(fake.db), session("owner"), values)
    expect(result).toMatchObject({ ok: false, error: { code } })
    if (field && !result.ok) expect(result.error.fields?.[field]).toBeDefined()
  })
})

describe("managing access", () => {
  it.each([
    ["applied", true, undefined],
    ["not_allowed", false, "CONFLICT"],
    ["not_found", false, "NOT_FOUND"],
  ])("maps revoking outcome %s", async (outcome, ok, code) => {
    const fake = createFakeDb({ rpc: () => ({ data: outcome }) })
    const result = await revokeInvitation(asDb(fake.db), session("owner"), INVITATION_ID)
    expect(result.ok).toBe(ok)
    if (!result.ok) expect(result.error.code).toBe(code)
  })

  it("removes a non-owner member of this wedding only", async () => {
    const fake = createFakeDb({ from: () => ({ data: [{ id: MEMBER_ID }] }) })
    expect(await removeMember(asDb(fake.db), session("owner"), MEMBER_ID)).toEqual({
      ok: true,
      data: undefined,
    })
    expect(fake.queries[0]).toMatchObject({
      table: "wedding_members",
      op: "delete",
      filters: [
        ["eq", "id", MEMBER_ID],
        ["eq", "wedding_id", WEDDING_ID],
        ["neq", "role", "owner"],
      ],
    })
  })

  it("reports a member RLS would not let us remove as not found", async () => {
    const fake = createFakeDb({ from: () => ({ data: [] }) })
    const result = await removeMember(asDb(fake.db), session("owner"), MEMBER_ID)
    expect(result).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
  })

  it("does not let partners or editors remove people", async () => {
    const fake = createFakeDb()
    const result = await removeMember(asDb(fake.db), session("partner"), MEMBER_ID)
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
    expect(fake.queries).toHaveLength(0)
  })

  it("lets a partner or editor leave, but not the owner", async () => {
    const fake = createFakeDb({ from: () => ({ data: [{ id: MEMBER_ID }] }) })
    expect((await leaveWedding(asDb(fake.db), session("editor"))).ok).toBe(true)
    expect(fake.queries[0]).toMatchObject({
      table: "wedding_members",
      op: "delete",
      filters: [
        ["eq", "wedding_id", WEDDING_ID],
        ["eq", "user_id", USER_ID],
      ],
    })

    const owner = await leaveWedding(asDb(createFakeDb().db), session("owner"))
    expect(owner).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
  })
})

describe("the invitee's link", () => {
  const token = deriveGuestToken("invitation", INVITATION_ID)
  const row = {
    id: INVITATION_ID,
    wedding_id: WEDDING_ID,
    email: "meera@example.com",
    role: "editor",
    status: "pending",
    expires_at: "2026-12-12T00:00:00Z",
    partner_one_name: "Rahul",
    partner_two_name: "Priya",
    inviter_name: "Rahul",
  }

  it("looks the invitation up by the token's hash", async () => {
    const fake = createFakeDb({ rpc: () => ({ data: row }) })
    const invitation = await getInvitation(asDb(fake.db), token)
    expect(fake.rpcCalls[0]).toEqual({
      name: "get_wedding_invitation",
      args: { p_token_hash: hashToken(token) },
    })
    expect(invitation).toMatchObject({
      id: INVITATION_ID,
      role: "editor",
      status: "pending",
      partnerOneName: "Rahul",
      inviterName: "Rahul",
    })
  })

  it("rejects malformed links without a database call", async () => {
    const fake = createFakeDb()
    expect(await getInvitation(asDb(fake.db), "not-a-token")).toBeNull()
    expect((await acceptInvitation(asDb(fake.db), "x".repeat(200))).ok).toBe(false)
    expect(fake.rpcCalls).toHaveLength(0)
  })

  it("accepts and reports whether the user newly joined", async () => {
    const accepted = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "accepted",
          wedding_id: WEDDING_ID,
          role: "editor",
          invitation_id: INVITATION_ID,
        },
      }),
    })
    expect(await acceptInvitation(asDb(accepted.db), token)).toEqual({
      ok: true,
      data: { weddingId: WEDDING_ID, role: "editor", invitationId: INVITATION_ID, joined: true },
    })
    expect(accepted.rpcCalls[0]).toEqual({
      name: "accept_wedding_invitation",
      args: { p_token_hash: hashToken(token) },
    })

    const again = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "already_member",
          wedding_id: WEDDING_ID,
          role: "editor",
          invitation_id: INVITATION_ID,
        },
      }),
    })
    const result = await acceptInvitation(asDb(again.db), token)
    expect(result.ok && result.data.joined).toBe(false)
  })

  it.each([
    ["wrong_account", "FORBIDDEN"],
    ["expired", "CONFLICT"],
    ["revoked", "CONFLICT"],
    ["used", "CONFLICT"],
    ["not_found", "NOT_FOUND"],
    ["not_allowed", "FORBIDDEN"],
  ])("explains the %s outcome", async (outcome, code) => {
    const fake = createFakeDb({ rpc: () => ({ data: { outcome } }) })
    expect(await acceptInvitation(asDb(fake.db), token)).toMatchObject({
      ok: false,
      error: { code },
    })
  })
})
