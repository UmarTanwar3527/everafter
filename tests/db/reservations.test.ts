import { createHash, randomUUID } from "node:crypto"

import pg from "pg"
import { describe, expect, inject, it } from "vitest"

import { anon, PG, seed, service, transaction, user, type Tx } from "./helpers"

/**
 * Phase 6: gift reservations. The seed's Coffee Machine is reserved by "Farah Ali (Demo)" with the
 * raw token "demo-reservation-token-coffee" and expires in five days.
 */

const rahul = user(seed.rahul)
const aisha = user(seed.aisha)
const hash = (token: string) => createHash("sha256").update(token).digest("hex")
const SEED_TOKEN = hash("demo-reservation-token-coffee")

const CREATE = "select * from public.create_gift_reservation($1, $2, $3, $4, $5, $6)"
const ACT = "select * from public.act_on_reservation($1, $2)"
const BY_TOKEN = "select * from public.get_reservation_by_token($1)"
const MANAGE = "select public.manage_gift_reservation($1, $2) as outcome"

/** A second reservable gift on the published demo wedding. */
async function addGift(tx: Tx, title = "Espresso Cups") {
  const { rows } = await tx.sql(
    `insert into public.wishlist_items (wedding_id, item_type, title, product_price, external_url, allow_reservation, allow_contributions)
     values ($1, 'physical', $2, 250000, 'https://www.example.com/cups', true, false) returning id`,
    [seed.rahulWedding, title]
  )
  return rows[0].id as string
}

const reserve = (tx: Tx, itemId: string, token: string, name = "Guest One") =>
  tx
    .as(service)
    .query(CREATE, [randomUUID(), itemId, name, " Guest.One@Example.com ", hash(token), 7])
    .then((result) => result.rows[0])

const act = (tx: Tx, token: string, action: string) =>
  tx
    .as(service)
    .query(ACT, [hash(token), action])
    .then((result) => result.rows[0])

describe("reserving a gift", () => {
  it("reserves an available gift and stores only the token's hash", async () => {
    await transaction(async (tx) => {
      const gift = await addGift(tx)
      const created = await reserve(tx, gift, "token-a")
      expect(created.outcome).toBe("created")

      const { rows } = await tx.sql(
        "select status, guest_email, reservation_token_hash, expires_at - created_at as hold from public.gift_reservations where id = $1",
        [created.reservation_id]
      )
      expect(rows[0]).toMatchObject({
        status: "reserved",
        guest_email: "guest.one@example.com",
        reservation_token_hash: hash("token-a"),
      })
      expect(rows[0].hold.days).toBe(7)

      const availability = await tx
        .as(anon)
        .query("select availability from public.get_public_wishlist($1) where id = $2", [
          seed.rahulWedding,
          gift,
        ])
      expect(availability.rows[0].availability).toBe("reserved")
    })
  })

  it("prevents a second reservation of the same gift", async () => {
    await transaction(async (tx) => {
      expect((await reserve(tx, seed.coffee, "token-b")).outcome).toBe("already_reserved")
      const gift = await addGift(tx)
      await reserve(tx, gift, "token-c")
      await act(tx, "token-c", "confirm_purchase")
      expect((await reserve(tx, gift, "token-d")).outcome).toBe("already_purchased")
    })
  })

  it("frees a gift whose hold has lapsed", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.gift_reservations set expires_at = now() - interval '1 minute' where reservation_token_hash = $1",
        [SEED_TOKEN]
      )
      expect((await reserve(tx, seed.coffee, "token-e")).outcome).toBe("created")
      const { rows } = await tx.sql(
        "select status from public.gift_reservations where reservation_token_hash = $1",
        [SEED_TOKEN]
      )
      expect(rows[0].status).toBe("expired")
    })
  })

  it("rejects cash dreams, hidden gifts and draft weddings", async () => {
    await transaction(async (tx) => {
      expect((await reserve(tx, seed.singapore, "token-f")).outcome).toBe("not_reservable")
      const gift = await addGift(tx)
      await tx.sql("update public.wishlist_items set is_public = false where id = $1", [gift])
      expect((await reserve(tx, gift, "token-g")).outcome).toBe("item_unavailable")
      await tx.sql("update public.weddings set status = 'draft', is_public = false where id = $1", [
        seed.rahulWedding,
      ])
      expect((await reserve(tx, seed.coffee, "token-h")).outcome).toBe("item_unavailable")
    })
  })

  it("is server-only", async () => {
    await transaction(async (tx) => {
      const args = [randomUUID(), seed.coffee, "X", "x@example.com", hash("t"), 7]
      expect((await tx.as(anon).fails(CREATE, args)).code).toBe(PG.insufficientPrivilege)
      expect((await tx.as(rahul).fails(CREATE, args)).code).toBe(PG.insufficientPrivilege)
      expect((await tx.as(anon).fails(BY_TOKEN, [SEED_TOKEN])).code).toBe(PG.insufficientPrivilege)
    })
  })
})

describe("simultaneous reservation attempts", () => {
  it("lets exactly one of two concurrent guests reserve a gift", async () => {
    const pool = new pg.Pool({ connectionString: inject("databaseUrl"), max: 3 })
    const itemId = randomUUID()
    try {
      await pool.query(
        `insert into public.wishlist_items (id, wedding_id, item_type, title, product_price, allow_reservation, allow_contributions)
         values ($1, $2, 'physical', 'Race Condition Kettle', 300000, true, false)`,
        [itemId, seed.rahulWedding]
      )

      const attempt = async (token: string) => {
        const client = await pool.connect()
        try {
          await client.query("begin")
          await client.query("set local role service_role")
          const { rows } = await client.query(CREATE, [
            randomUUID(),
            itemId,
            token,
            `${token}@example.com`,
            hash(token),
            7,
          ])
          // Hold the transaction open briefly so both attempts overlap.
          await new Promise((resolve) => setTimeout(resolve, 150))
          await client.query("commit")
          return rows[0].outcome as string
        } catch (error) {
          await client.query("rollback")
          throw error
        } finally {
          client.release()
        }
      }

      const outcomes = await Promise.all([attempt("racer-one"), attempt("racer-two")])
      expect(outcomes.sort()).toEqual(["already_reserved", "created"])
      const { rows } = await pool.query(
        "select count(*)::int as n from public.gift_reservations where wishlist_item_id = $1",
        [itemId]
      )
      expect(rows[0].n).toBe(1)
    } finally {
      await pool.query("delete from public.gift_reservations where wishlist_item_id = $1", [itemId])
      await pool.query("delete from public.wishlist_items where id = $1", [itemId])
      await pool.end()
    }
  })
})

describe("the guest's reservation link", () => {
  it("opens the reservation with a valid token only", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(service).query(BY_TOKEN, [SEED_TOKEN])
      expect(rows[0]).toMatchObject({
        status: "reserved",
        guest_name: "Farah Ali (Demo)",
        item_title: "Coffee Machine",
        external_url: "https://www.example.com/products/coffee-machine",
        wedding_slug: "rahul-priya-demo",
        can_extend: true,
      })
      expect((await tx.as(service).query(BY_TOKEN, [hash("wrong-token")])).rows).toHaveLength(0)
    })
  })

  it("marks the gift purchased once (guest-confirmed)", async () => {
    await transaction(async (tx) => {
      const first = await act(tx, "demo-reservation-token-coffee", "confirm_purchase")
      expect(first).toMatchObject({
        outcome: "applied",
        status: "purchased",
        newly_purchased: true,
      })
      const again = await act(tx, "demo-reservation-token-coffee", "confirm_purchase")
      expect(again).toMatchObject({ outcome: "duplicate", newly_purchased: false })
      expect((await act(tx, "demo-reservation-token-coffee", "cancel")).outcome).toBe("not_allowed")

      const { rows } = await tx
        .as(anon)
        .query("select availability from public.get_public_wishlist($1) where id = $2", [
          seed.rahulWedding,
          seed.coffee,
        ])
      expect(rows[0].availability).toBe("purchased")
    })
  })

  it("cancels a hold and makes the gift available again", async () => {
    await transaction(async (tx) => {
      expect(await act(tx, "demo-reservation-token-coffee", "cancel")).toMatchObject({
        outcome: "applied",
        status: "cancelled",
      })
      expect((await act(tx, "demo-reservation-token-coffee", "confirm_purchase")).outcome).toBe(
        "not_allowed"
      )
      expect((await reserve(tx, seed.coffee, "token-next")).outcome).toBe("created")
    })
  })

  it("extends a hold by a week, never beyond 30 days", async () => {
    await transaction(async (tx) => {
      const before = await tx.sql(
        "select expires_at from public.gift_reservations where reservation_token_hash = $1",
        [SEED_TOKEN]
      )
      expect((await act(tx, "demo-reservation-token-coffee", "extend")).outcome).toBe("applied")
      const after = await tx.sql(
        "select expires_at, created_at from public.gift_reservations where reservation_token_hash = $1",
        [SEED_TOKEN]
      )
      const added = after.rows[0].expires_at.getTime() - before.rows[0].expires_at.getTime()
      expect(added).toBe(7 * 24 * 60 * 60 * 1000)

      for (let i = 0; i < 4; i += 1) await act(tx, "demo-reservation-token-coffee", "extend")
      const capped = await tx.sql(
        "select expires_at - created_at as hold from public.gift_reservations where reservation_token_hash = $1",
        [SEED_TOKEN]
      )
      expect(capped.rows[0].hold.days).toBe(30)
      expect((await act(tx, "demo-reservation-token-coffee", "extend")).outcome).toBe("not_allowed")
    })
  })

  it("lets a guest confirm a purchase after the hold lapsed, unless someone else holds the gift", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.gift_reservations set expires_at = now() - interval '1 hour' where reservation_token_hash = $1",
        [SEED_TOKEN]
      )
      const view = await tx.as(service).query(BY_TOKEN, [SEED_TOKEN])
      expect(view.rows[0]).toMatchObject({ status: "expired", can_extend: false })

      await reserve(tx, seed.coffee, "token-other")
      expect((await act(tx, "demo-reservation-token-coffee", "confirm_purchase")).outcome).toBe(
        "taken"
      )
      await act(tx, "token-other", "cancel")
      expect((await act(tx, "demo-reservation-token-coffee", "confirm_purchase")).outcome).toBe(
        "applied"
      )
    })
  })

  it("reports an unknown token as not found", async () => {
    await transaction(async (tx) => {
      expect((await act(tx, "nobody", "cancel")).outcome).toBe("not_found")
    })
  })
})

describe("the couple's gift management", () => {
  const seedReservation = async (tx: Tx) =>
    (
      await tx.sql("select id from public.gift_reservations where reservation_token_hash = $1", [
        SEED_TOKEN,
      ])
    ).rows[0].id as string

  it("lets the couple release, mark purchased or extend their own reservations", async () => {
    await transaction(async (tx) => {
      const id = await seedReservation(tx)
      expect((await tx.as(rahul).query(MANAGE, [id, "extend"])).rows[0].outcome).toBe("applied")
      expect((await tx.as(rahul).query(MANAGE, [id, "mark_purchased"])).rows[0].outcome).toBe(
        "applied"
      )
      expect((await tx.as(rahul).query(MANAGE, [id, "mark_purchased"])).rows[0].outcome).toBe(
        "not_allowed"
      )
      expect((await tx.as(rahul).query(MANAGE, [id, "release"])).rows[0].outcome).toBe("applied")
      const { rows } = await tx.sql("select status from public.gift_reservations where id = $1", [
        id,
      ])
      expect(rows[0].status).toBe("cancelled")
    })
  })

  it("never lets anyone else touch them", async () => {
    await transaction(async (tx) => {
      const id = await seedReservation(tx)
      expect((await tx.as(aisha).query(MANAGE, [id, "release"])).rows[0].outcome).toBe("not_found")
      expect((await tx.as(anon).fails(MANAGE, [id, "release"])).code).toBe(PG.insufficientPrivilege)
      const { rows } = await tx.sql("select status from public.gift_reservations where id = $1", [
        id,
      ])
      expect(rows[0].status).toBe("reserved")
    })
  })
})

describe("expiry and reminders", () => {
  it("expires abandoned checkouts and lapsed holds", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.contributions set expires_at = now() - interval '1 minute' where status = 'pending'"
      )
      await tx.sql(
        "update public.gift_reservations set expires_at = now() - interval '1 minute' where status = 'reserved'"
      )
      const { rows } = await tx.as(service).query("select * from public.expire_stale_records()")
      expect(rows[0]).toEqual({ contributions_expired: 1, reservations_expired: 1 })
      expect(
        (await tx.as(service).query("select * from public.expire_stale_records()")).rows[0]
      ).toEqual({ contributions_expired: 0, reservations_expired: 0 })
    })
  })

  it("finds holds ending soon that have not been reminded, once", async () => {
    await transaction(async (tx) => {
      const due =
        "select id, guest_email, item_title from public.get_reservations_due_reminder(48, 100)"
      expect((await tx.as(service).query(due)).rows).toHaveLength(0)

      await tx.sql(
        "update public.gift_reservations set expires_at = now() + interval '20 hours' where reservation_token_hash = $1",
        [SEED_TOKEN]
      )
      const { rows } = await tx.as(service).query(due)
      expect(rows).toEqual([
        expect.objectContaining({
          guest_email: "farah.demo@example.com",
          item_title: "Coffee Machine",
        }),
      ])
      await tx.as(service).query("select public.mark_reservation_reminded($1)", [rows[0].id])
      expect((await tx.as(service).query(due)).rows).toHaveLength(0)
    })
  })
})
