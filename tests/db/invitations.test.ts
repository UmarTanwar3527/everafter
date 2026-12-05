import { createHash, randomUUID } from "node:crypto"

import { describe, expect, it } from "vitest"

import { anon, PG, seed, transaction, user, type Tx } from "./helpers"

/**
 * Wedding invitations (partners and editors). Seed: Rahul owns the published demo wedding and Priya
 * is its partner; Aisha owns a different wedding.
 */

const rahul = user(seed.rahul)
const priya = user(seed.priya)
const aisha = user(seed.aisha)
const hash = (token: string) => createHash("sha256").update(token).digest("hex")

const CREATE = "select * from public.create_wedding_invitation($1, $2, $3, $4, $5)"
const REVOKE = "select public.revoke_wedding_invitation($1) as outcome"
const GET = "select * from public.get_wedding_invitation($1)"
const ACCEPT = "select * from public.accept_wedding_invitation($1)"

const invite = (
  tx: Tx,
  token: string,
  {
    email = " Meera.Kapoor@Example.com ",
    role = "partner",
    as = rahul,
    wedding = seed.rahulWedding,
  } = {}
) =>
  tx
    .as(as)
    .query(CREATE, [randomUUID(), wedding, email, role, hash(token)])
    .then((result) => result.rows[0])

const accept = (tx: Tx, token: string, userId: string) =>
  tx
    .as(user(userId))
    .query(ACCEPT, [hash(token)])
    .then((result) => result.rows[0])

describe("inviting people to a wedding", () => {
  it("lets the owner invite by email and stores only the link's hash", async () => {
    await transaction(async (tx) => {
      const created = await invite(tx, "invite-a")
      expect(created.outcome).toBe("created")

      const { rows } = await tx.sql(
        "select email, role, status, token_hash, invited_by, expires_at - created_at as validity from public.wedding_invitations where id = $1",
        [created.invitation_id]
      )
      expect(rows[0]).toMatchObject({
        email: "meera.kapoor@example.com",
        role: "partner",
        status: "pending",
        token_hash: hash("invite-a"),
        invited_by: seed.rahul,
      })
      expect(rows[0].validity.days).toBe(7)
    })
  })

  it("shows invitations to the wedding's members but never the token hash", async () => {
    await transaction(async (tx) => {
      const created = await invite(tx, "invite-b")

      const visible = await tx
        .as(priya)
        .query("select id, email, role, status from public.wedding_invitations")
      expect(visible.rows).toEqual([
        expect.objectContaining({ id: created.invitation_id, status: "pending" }),
      ])

      const outsider = await tx.as(aisha).query("select id from public.wedding_invitations")
      expect(outsider.rows).toHaveLength(0)

      const tokenRead = await tx
        .as(rahul)
        .fails("select token_hash from public.wedding_invitations")
      expect(tokenRead.code).toBe(PG.insufficientPrivilege)

      const directInsert = await tx
        .as(rahul)
        .fails(
          "insert into public.wedding_invitations (wedding_id, email, role, token_hash, expires_at) values ($1, 'x@example.com', 'editor', $2, now() + interval '1 day')",
          [seed.rahulWedding, hash("direct")]
        )
      expect(directInsert.code).toBe(PG.insufficientPrivilege)
    })
  })

  it("allows only the owner to invite", async () => {
    await transaction(async (tx) => {
      expect((await invite(tx, "by-partner", { as: priya })).outcome).toBe("not_allowed")
      expect((await invite(tx, "by-outsider", { as: aisha })).outcome).toBe("not_allowed")

      const anonymous = await tx
        .as(anon)
        .fails(CREATE, [randomUUID(), seed.rahulWedding, "x@example.com", "editor", hash("anon")])
      expect(anonymous.code).toBe(PG.insufficientPrivilege)

      const owner = await tx
        .as(rahul)
        .fails(CREATE, [
          randomUUID(),
          seed.rahulWedding,
          "x@example.com",
          "owner",
          hash("owner-role"),
        ])
      expect(owner.code).toBe(PG.invalidParameterValue)
    })
  })

  it("refuses to invite someone who is already a member", async () => {
    await transaction(async (tx) => {
      const result = await invite(tx, "existing", { email: "PRIYA.demo@example.com" })
      expect(result.outcome).toBe("already_member")
    })
  })

  it("replaces an open invitation when the same email is invited again", async () => {
    await transaction(async (tx) => {
      const first = await invite(tx, "first")
      const second = await invite(tx, "second", { role: "editor" })
      expect(second.outcome).toBe("created")

      const { rows } = await tx.sql(
        "select id, status, role from public.wedding_invitations where wedding_id = $1 order by created_at, status",
        [seed.rahulWedding]
      )
      const byId = Object.fromEntries(rows.map((row) => [row.id, row]))
      expect(byId[first.invitation_id].status).toBe("revoked")
      expect(byId[second.invitation_id]).toMatchObject({ status: "pending", role: "editor" })
    })
  })

  it("caps a wedding at ten people, counting open invitations", async () => {
    await transaction(async (tx) => {
      // Rahul and Priya are members: eight more invitations fit.
      for (let index = 0; index < 8; index += 1) {
        const created = await invite(tx, `limit-${index}`, { email: `guest${index}@example.com` })
        expect(created.outcome).toBe("created")
      }
      expect((await invite(tx, "limit-9", { email: "one.more@example.com" })).outcome).toBe(
        "limit_reached"
      )
      // Re-inviting an existing invitee replaces their invitation, so it still fits.
      expect((await invite(tx, "limit-again", { email: "guest0@example.com" })).outcome).toBe(
        "created"
      )
    })
  })
})

describe("reading an invitation by its link", () => {
  it("shows the couple, role and inviter's first name to anyone holding the link", async () => {
    await transaction(async (tx) => {
      const created = await invite(tx, "read-me", { role: "editor" })
      const { rows } = await tx.as(anon).query(GET, [hash("read-me")])
      expect(rows[0]).toMatchObject({
        id: created.invitation_id,
        wedding_id: seed.rahulWedding,
        email: "meera.kapoor@example.com",
        role: "editor",
        status: "pending",
        inviter_name: "Rahul",
      })
      expect(rows[0].partner_one_name).toBeTruthy()

      expect((await tx.as(anon).query(GET, [hash("unknown")])).rows).toHaveLength(0)
    })
  })

  it("reports a lapsed invitation as expired", async () => {
    await transaction(async (tx) => {
      const created = await invite(tx, "lapsed")
      await tx.sql(
        "update public.wedding_invitations set created_at = now() - interval '8 days', expires_at = now() - interval '1 day' where id = $1",
        [created.invitation_id]
      )
      const { rows } = await tx.as(anon).query(GET, [hash("lapsed")])
      expect(rows[0].status).toBe("expired")
    })
  })
})

describe("accepting an invitation", () => {
  it("makes the invited account a member with the invited role", async () => {
    await transaction(async (tx) => {
      await invite(tx, "accept-me", { role: "editor" })
      const meera = await tx.createUser({ email: "meera.kapoor@example.com", fullName: "Meera" })

      const result = await accept(tx, "accept-me", meera)
      expect(result).toMatchObject({
        outcome: "accepted",
        wedding_id: seed.rahulWedding,
        role: "editor",
      })

      const membership = await tx.sql(
        "select role from public.wedding_members where wedding_id = $1 and user_id = $2",
        [seed.rahulWedding, meera]
      )
      expect(membership.rows[0].role).toBe("editor")

      const invitation = await tx.as(anon).query(GET, [hash("accept-me")])
      expect(invitation.rows[0].status).toBe("accepted")

      // The new member can now open the wedding through RLS.
      const wedding = await tx
        .as(user(meera))
        .query("select id from public.weddings where id = $1", [seed.rahulWedding])
      expect(wedding.rows).toHaveLength(1)

      // Opening the link again is harmless.
      expect((await accept(tx, "accept-me", meera)).outcome).toBe("already_member")
    })
  })

  it("rejects an account with a different email, and a link someone else already used", async () => {
    await transaction(async (tx) => {
      await invite(tx, "not-yours")
      const stranger = await tx.createUser({ email: "stranger@example.com" })
      expect((await accept(tx, "not-yours", stranger)).outcome).toBe("wrong_account")

      const member = await tx.sql(
        "select 1 from public.wedding_members where wedding_id = $1 and user_id = $2",
        [seed.rahulWedding, stranger]
      )
      expect(member.rows).toHaveLength(0)

      const meera = await tx.createUser({ email: "Meera.Kapoor@example.com" })
      expect((await accept(tx, "not-yours", meera)).outcome).toBe("accepted")
      expect((await accept(tx, "not-yours", stranger)).outcome).toBe("used")
    })
  })

  it("rejects expired, revoked and unknown invitations", async () => {
    await transaction(async (tx) => {
      const meera = await tx.createUser({ email: "meera.kapoor@example.com" })

      const lapsed = await invite(tx, "expired-link")
      await tx.sql(
        "update public.wedding_invitations set created_at = now() - interval '8 days', expires_at = now() - interval '1 day' where id = $1",
        [lapsed.invitation_id]
      )
      expect((await accept(tx, "expired-link", meera)).outcome).toBe("expired")

      const revoked = await invite(tx, "revoked-link")
      expect((await tx.as(rahul).query(REVOKE, [revoked.invitation_id])).rows[0].outcome).toBe(
        "applied"
      )
      expect((await accept(tx, "revoked-link", meera)).outcome).toBe("revoked")

      expect((await accept(tx, "no-such-link", meera)).outcome).toBe("not_found")
    })
  })

  it("closes the invitation without changing the role of an existing member", async () => {
    await transaction(async (tx) => {
      const meera = await tx.createUser({ email: "meera.kapoor@example.com" })
      await invite(tx, "first-invite", { role: "editor" })
      await accept(tx, "first-invite", meera)

      // An invitation created before Meera joined (inserted directly, as the service role would).
      await tx.sql(
        `insert into public.wedding_invitations (wedding_id, email, role, token_hash, expires_at)
         values ($1, 'meera.kapoor@example.com', 'partner', $2, now() + interval '7 days')`,
        [seed.rahulWedding, hash("stale-invite")]
      )
      const result = await accept(tx, "stale-invite", meera)
      expect(result).toMatchObject({ outcome: "already_member", role: "editor" })
    })
  })

  it("refuses signed-out callers and suspended accounts", async () => {
    await transaction(async (tx) => {
      await invite(tx, "guarded")
      const anonymous = await tx.as(anon).fails(ACCEPT, [hash("guarded")])
      expect(anonymous.code).toBe(PG.insufficientPrivilege)

      const meera = await tx.createUser({ email: "meera.kapoor@example.com" })
      await tx.sql(
        "update public.profiles set status = 'suspended', suspended_at = now() where id = $1",
        [meera]
      )
      expect((await accept(tx, "guarded", meera)).outcome).toBe("not_allowed")
    })
  })

  it("gives editors content rights but not publishing rights", async () => {
    await transaction(async (tx) => {
      await invite(tx, "editor-link", { role: "editor" })
      const meera = await tx.createUser({ email: "meera.kapoor@example.com" })
      await accept(tx, "editor-link", meera)

      const content = await tx
        .as(user(meera))
        .query("update public.weddings set story = 'Edited by Meera' where id = $1 returning id", [
          seed.rahulWedding,
        ])
      expect(content.rows).toHaveLength(1)

      const publish = await tx
        .as(user(meera))
        .fails("update public.weddings set status = 'draft' where id = $1", [seed.rahulWedding])
      expect(publish.code).toBe(PG.insufficientPrivilege)
    })
  })
})

describe("revoking invitations and removing members", () => {
  it("lets only the owner revoke an open invitation", async () => {
    await transaction(async (tx) => {
      const created = await invite(tx, "to-revoke")
      expect((await tx.as(priya).query(REVOKE, [created.invitation_id])).rows[0].outcome).toBe(
        "not_found"
      )
      expect((await tx.as(rahul).query(REVOKE, [created.invitation_id])).rows[0].outcome).toBe(
        "applied"
      )
      expect((await tx.as(rahul).query(REVOKE, [created.invitation_id])).rows[0].outcome).toBe(
        "not_allowed"
      )
    })
  })

  it("lets the owner remove a member and a member leave, but never removes the owner", async () => {
    await transaction(async (tx) => {
      await invite(tx, "leaver", { role: "editor" })
      const meera = await tx.createUser({ email: "meera.kapoor@example.com" })
      await accept(tx, "leaver", meera)

      const left = await tx
        .as(user(meera))
        .query(
          "delete from public.wedding_members where wedding_id = $1 and user_id = $2 returning id",
          [seed.rahulWedding, meera]
        )
      expect(left.rows).toHaveLength(1)

      const removedPartner = await tx
        .as(rahul)
        .query(
          "delete from public.wedding_members where wedding_id = $1 and user_id = $2 returning id",
          [seed.rahulWedding, seed.priya]
        )
      expect(removedPartner.rows).toHaveLength(1)

      const removedOwner = await tx
        .as(rahul)
        .query(
          "delete from public.wedding_members where wedding_id = $1 and role = 'owner' returning id",
          [seed.rahulWedding]
        )
      expect(removedOwner.rows).toHaveLength(0)
    })
  })
})
