import { describe, expect, it } from "vitest"

import { anon, PG, seed, transaction } from "./helpers"

type WishlistRow = {
  id: string
  title: string
  item_type: string
  raised_amount: string | null
  funded_percent: number | null
  contributor_count: number | null
  availability: string | null
}

const wishlist = "select * from public.get_public_wishlist($1)"

describe("public wedding page API (guests, no account)", () => {
  it("returns a published, public wedding with public-safe fields only", async () => {
    await transaction(async (tx) => {
      const { rows, fields } = await tx
        .as(anon)
        .query("select * from public.get_public_wedding($1)", ["rahul-priya-demo"])
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({
        slug: "rahul-priya-demo",
        partner_one_name: "Rahul",
        city: "Jaipur",
      })
      const columns = fields.map((field) => field.name)
      for (const hidden of [
        "owner_id",
        "status",
        "suspended_at",
        "suspension_reason",
        "onboarding_step",
      ]) {
        expect(columns).not.toContain(hidden)
      }
    })
  })

  it("matches slugs case-insensitively and ignores surrounding whitespace", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx
        .as(anon)
        .query("select id from public.get_public_wedding($1)", ["  Rahul-Priya-Demo "])
      expect(rows).toHaveLength(1)
    })
  })

  it("never exposes draft, private, archived or suspended weddings", async () => {
    await transaction(async (tx) => {
      const guest = tx.as(anon)
      expect(
        (await guest.query("select 1 from public.get_public_wedding('aisha-kabir-demo')")).rows
      ).toHaveLength(0)
      expect((await guest.query(wishlist, [seed.aishaWedding])).rows).toHaveLength(0)

      await tx.sql("update public.weddings set is_public = false where id = $1", [
        seed.rahulWedding,
      ])
      expect(
        (await guest.query("select 1 from public.get_public_wedding('rahul-priya-demo')")).rows
      ).toHaveLength(0)
      expect((await guest.query(wishlist, [seed.rahulWedding])).rows).toHaveLength(0)

      await tx.sql(
        "update public.weddings set is_public = true, suspended_at = now() where id = $1",
        [seed.rahulWedding]
      )
      expect(
        (await guest.query("select 1 from public.get_public_wedding('rahul-priya-demo')")).rows
      ).toHaveLength(0)

      await tx.sql(
        "update public.weddings set suspended_at = null, status = 'archived' where id = $1",
        [seed.rahulWedding]
      )
      expect(
        (await guest.query("select 1 from public.get_public_wedding('rahul-priya-demo')")).rows
      ).toHaveLength(0)
    })
  })

  it("hides weddings whose owner account is suspended", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.profiles set status = 'suspended', suspended_at = now() where id = $1",
        [seed.rahul]
      )
      expect(
        (await tx.as(anon).query("select 1 from public.get_public_wedding('rahul-priya-demo')"))
          .rows
      ).toHaveLength(0)
    })
  })

  it("publishes date, venue and city only when the couple chooses to", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.weddings set show_date = false, show_venue = false where id = $1",
        [seed.rahulWedding]
      )
      const { rows } = await tx
        .as(anon)
        .query(
          "select wedding_date, venue, city from public.get_public_wedding('rahul-priya-demo')"
        )
      expect(rows[0]).toEqual({ wedding_date: null, venue: null, city: "Jaipur" })
    })
  })

  it("lists only active/completed public items and computes funding from verified payments", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(anon).query<WishlistRow>(wishlist, [seed.rahulWedding])
      expect(rows.map((row) => row.title)).toEqual([
        "Singapore Honeymoon",
        "First Home",
        "Coffee Machine",
        "Living Room Furniture",
        "Dream Vacation",
      ])

      const byTitle = Object.fromEntries(rows.map((row) => [row.title, row]))
      // Paid ₹5,001 + ₹11,000 + ₹2,101 + (₹10,001 − ₹5,000 refunded); pending ₹1,001 and failed ₹5,001 excluded.
      expect(byTitle["Singapore Honeymoon"]).toMatchObject({
        raised_amount: "2310300",
        funded_percent: 15,
        contributor_count: 4,
      })
      expect(byTitle["First Home"]).toMatchObject({
        raised_amount: "7200000",
        funded_percent: 14,
        contributor_count: 2,
      })
      expect(byTitle["Living Room Furniture"]).toMatchObject({
        raised_amount: "7500000",
        funded_percent: 100,
      })
      expect(byTitle["Coffee Machine"]).toMatchObject({
        item_type: "physical",
        raised_amount: null,
        funded_percent: null,
        contributor_count: null,
        availability: "reserved",
      })
    })
  })

  it("never counts pending, failed or expired contributions, even large ones", async () => {
    await transaction(async (tx) => {
      for (const status of ["pending", "failed", "expired"]) {
        await tx.sql(
          `insert into public.contributions (wishlist_item_id, guest_name, guest_email, amount, status, is_test)
           values ($1, 'Big Spender (Test)', 'big@example.com', 100000000, $2, true)`,
          [seed.singapore, status]
        )
      }
      const { rows } = await tx.as(anon).query<WishlistRow>(wishlist, [seed.rahulWedding])
      expect(rows.find((row) => row.title === "Singapore Honeymoon")?.raised_amount).toBe("2310300")
    })
  })

  it("respects privacy settings for amounts and contributor counts", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.weddings set show_contribution_amounts = false, show_contributor_names = false where id = $1",
        [seed.rahulWedding]
      )
      const { rows } = await tx.as(anon).query<WishlistRow>(wishlist, [seed.rahulWedding])
      const singapore = rows.find((row) => row.title === "Singapore Honeymoon")
      expect(singapore).toMatchObject({
        raised_amount: null,
        contributor_count: null,
        funded_percent: 15,
      })
    })
  })

  it("derives gift availability, treating expired reservations as available", async () => {
    await transaction(async (tx) => {
      const availability = async () =>
        (await tx.as(anon).query<WishlistRow>(wishlist, [seed.rahulWedding])).rows.find(
          (row) => row.title === "Coffee Machine"
        )?.availability

      expect(await availability()).toBe("reserved")
      await tx.sql("update public.gift_reservations set expires_at = now() - interval '1 minute'")
      expect(await availability()).toBe("available")
      await tx.sql("update public.gift_reservations set status = 'purchased', purchased_at = now()")
      expect(await availability()).toBe("purchased")
    })
  })

  it("does not return guest emails, messages or reservation tokens", async () => {
    await transaction(async (tx) => {
      const { fields } = await tx.as(anon).query(wishlist, [seed.rahulWedding])
      const columns = fields.map((field) => field.name)
      for (const hidden of [
        "guest_email",
        "guest_name",
        "message",
        "reservation_token_hash",
        "wedding_id",
      ]) {
        expect(columns).not.toContain(hidden)
      }
    })
  })

  it("lets guests read active categories but no tables with personal or financial data", async () => {
    await transaction(async (tx) => {
      const guest = tx.as(anon)
      const categories = await guest.query(
        "select slug from public.wishlist_categories order by sort_order"
      )
      expect(categories.rows).toHaveLength(6)

      for (const table of [
        "weddings",
        "wishlist_items",
        "contributions",
        "payments",
        "payment_events",
        "refunds",
        "gift_reservations",
        "profiles",
        "admin_users",
        "reports",
        "rate_limits",
      ]) {
        const error = await guest.fails(`select * from public.${table} limit 1`)
        expect(error.code, table).toBe(PG.insufficientPrivilege)
      }
    })
  })

  it("does not let guests call server-only functions", async () => {
    await transaction(async (tx) => {
      const error = await tx.as(anon).fails("select public.check_rate_limit('k', 5, 60)")
      expect(error.code).toBe(PG.insufficientPrivilege)
      const slugError = await tx.as(anon).fails("select public.is_slug_available('anything')")
      expect(slugError.code).toBe(PG.insufficientPrivilege)
    })
  })
})
