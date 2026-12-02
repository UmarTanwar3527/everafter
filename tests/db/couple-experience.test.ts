import { describe, expect, it } from "vitest"

import { anon, PG, seed, transaction, user } from "./helpers"

/**
 * Phase 3 database API: the couple's preview, dashboard reads, reordering and slug suggestions
 * (supabase/migrations/20261202200000_couple_experience.sql).
 *
 * Expected figures come from supabase/seed.sql ("Rahul & Priya"):
 *   verified contributions: Singapore ₹23,103 · First Home ₹72,000 · Living Room ₹75,000 (funded)
 *   · Dream Vacation ₹2,501 — 10 verified contributions from 9 distinct guests.
 */

const rahul = user(seed.rahul)
const priya = user(seed.priya)
const aisha = user(seed.aisha)

const SQL = {
  preview: "select * from public.get_wedding_preview($1)",
  wishlistPreview: "select * from public.get_wishlist_preview($1)",
  publicWishlist: "select * from public.get_public_wishlist($1)",
  dashboard: "select * from public.get_dashboard_wishlist($1)",
  stats: "select * from public.get_wedding_stats($1)",
  activity: "select * from public.get_wedding_activity($1, $2)",
  reorder: "select public.reorder_wishlist_items($1, $2::uuid[]) as updated",
  firstSlug: "select public.first_available_slug($1::text[]) as slug",
} as const

describe("wedding preview (what guests will see)", () => {
  it("lets a couple preview their own draft wedding", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(aisha).query(SQL.preview, [seed.aishaWedding])
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ slug: "aisha-kabir-demo", partner_one_name: "Aisha" })

      const items = await tx.as(aisha).query(SQL.wishlistPreview, [seed.aishaWedding])
      expect(items.rows.map((row) => row.title)).toEqual(["Goa Honeymoon"])

      // The same draft is invisible to guests.
      const publicView = await tx.as(anon).query(SQL.publicWishlist, [seed.aishaWedding])
      expect(publicView.rows).toHaveLength(0)
    })
  })

  it("never previews someone else's wedding", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(aisha).query(SQL.preview, [seed.rahulWedding])).rows).toHaveLength(0)
      expect(
        (await tx.as(aisha).query(SQL.wishlistPreview, [seed.rahulWedding])).rows
      ).toHaveLength(0)
      const error = await tx.as(anon).fails(SQL.preview, [seed.rahulWedding])
      expect(error.code).toBe(PG.insufficientPrivilege)
    })
  })

  it("matches the public page exactly for a published wedding", async () => {
    await transaction(async (tx) => {
      const preview = await tx.as(rahul).query(SQL.wishlistPreview, [seed.rahulWedding])
      const guests = await tx.as(anon).query(SQL.publicWishlist, [seed.rahulWedding])
      expect(preview.rows).toEqual(guests.rows)
      expect(preview.rows.map((row) => row.title)).not.toContain("Surprise for Priya (hidden)")
      expect(preview.rows.map((row) => row.title)).not.toContain("Old idea (archived)")
    })
  })

  it("applies the couple's privacy settings, like the public page", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        `update public.weddings
            set show_venue = false, show_contribution_amounts = false, show_contributor_names = false
          where id = $1`,
        [seed.rahulWedding]
      )
      const wedding = (await tx.as(rahul).query(SQL.preview, [seed.rahulWedding])).rows[0]
      expect(wedding.venue).toBeNull()
      expect(wedding.city).toBe("Jaipur")

      const singapore = (
        await tx.as(rahul).query(SQL.wishlistPreview, [seed.rahulWedding])
      ).rows.find((row) => row.id === seed.singapore)
      expect(singapore).toMatchObject({
        raised_amount: null,
        contributor_count: null,
        funded_percent: 15,
      })
    })
  })
})

describe("dashboard wishlist", () => {
  it("shows the couple every item with unmasked, verified funding", async () => {
    await transaction(async (tx) => {
      // Even with amounts hidden from guests, the couple sees what was raised.
      await tx.sql("update public.weddings set show_contribution_amounts = false where id = $1", [
        seed.rahulWedding,
      ])
      const { rows } = await tx.as(priya).query(SQL.dashboard, [seed.rahulWedding])

      expect(rows.map((row) => row.title)).toEqual([
        "Singapore Honeymoon",
        "First Home",
        "Coffee Machine",
        "Living Room Furniture",
        "Dream Vacation",
        "Surprise for Priya (hidden)",
        "Old idea (archived)",
      ])

      const byId = new Map(rows.map((row) => [row.id, row]))
      expect(byId.get(seed.singapore)).toMatchObject({
        raised_amount: "2310300",
        contributor_count: 4,
        has_history: true,
        category_name: "Honeymoon & Travel",
      })
      expect(byId.get(seed.livingRoom)).toMatchObject({ raised_amount: "7500000" })
      expect(byId.get(seed.coffee)).toMatchObject({
        availability: "reserved",
        has_history: true,
        raised_amount: "0",
      })
      const hidden = rows.find((row) => row.title === "Surprise for Priya (hidden)")
      expect(hidden).toMatchObject({ is_public: false, has_history: false, availability: null })
    })
  })

  it("is empty for anyone who is not a member of the wedding", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(aisha).query(SQL.dashboard, [seed.rahulWedding])).rows).toHaveLength(0)
      const error = await tx.as(anon).fails(SQL.dashboard, [seed.rahulWedding])
      expect(error.code).toBe(PG.insufficientPrivilege)
    })
  })
})

describe("dashboard statistics", () => {
  it("computes every figure from verified records only", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(rahul).query(SQL.stats, [seed.rahulWedding])
      expect(rows).toEqual([
        {
          total_raised: "17260400", // ₹1,72,604
          contribution_count: 10,
          contributor_count: 9,
          item_count: 6, // archived item excluded
          dream_count: 5,
          dreams_funded: 1, // Living Room Furniture
          remaining_funding: "67739600", // open dreams only, never negative per dream
          gift_count: 1,
          gifts_reserved: 1,
          gifts_purchased: 0,
          includes_test_data: true,
        },
      ])
    })
  })

  it("ignores pending and failed contributions and expired reservations", async () => {
    await transaction(async (tx) => {
      const before = (await tx.as(rahul).query(SQL.stats, [seed.rahulWedding])).rows[0]

      await tx.sql(
        `insert into public.contributions (wishlist_item_id, guest_name, guest_email, amount, status, is_test)
         values ($1, 'Late Guest', 'late@example.com', 9900000, 'pending', true),
                ($1, 'Card Declined', 'declined@example.com', 9900000, 'failed', true)`,
        [seed.firstHome]
      )
      await tx.sql(
        "update public.gift_reservations set expires_at = now() - interval '1 minute' where wishlist_item_id = $1",
        [seed.coffee]
      )

      const after = (await tx.as(rahul).query(SQL.stats, [seed.rahulWedding])).rows[0]
      expect(after.total_raised).toBe(before.total_raised)
      expect(after.contribution_count).toBe(before.contribution_count)
      expect(after.gifts_reserved).toBe(0)
    })
  })

  it("reports zeros for an empty wedding and nothing to non-members", async () => {
    await transaction(async (tx) => {
      const empty = (await tx.as(aisha).query(SQL.stats, [seed.aishaWedding])).rows[0]
      expect(empty).toMatchObject({
        total_raised: "0",
        contributor_count: 0,
        item_count: 1,
        dreams_funded: 0,
        remaining_funding: "12000000",
        includes_test_data: false,
      })

      expect((await tx.as(aisha).query(SQL.stats, [seed.rahulWedding])).rows).toHaveLength(0)
      const error = await tx.as(anon).fails(SQL.stats, [seed.rahulWedding])
      expect(error.code).toBe(PG.insufficientPrivilege)
    })
  })
})

describe("recent activity", () => {
  it("lists verified contributions and active reservations, newest first", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(rahul).query(SQL.activity, [seed.rahulWedding, 50])

      expect(rows).toHaveLength(11) // 10 verified contributions + 1 reservation
      expect(rows[0]).toMatchObject({
        kind: "gift_reserved",
        item_title: "Coffee Machine",
        amount: null,
      })
      const dates = rows.map((row) => new Date(row.occurred_at).getTime())
      expect(dates).toEqual([...dates].sort((a, b) => b - a))

      const titles = rows.map((row) => row.message)
      expect(titles).not.toContain("Pending — must not count")
      expect(titles).not.toContain("Failed — must not count")

      // Refunds are netted off; anonymity is reported so the UI can label it.
      expect(rows.find((row) => row.guest_name === "Rohan Gupta (Demo)")?.amount).toBe("500100")
      expect(rows.find((row) => row.guest_name === "Vikram Mehta (Demo)")?.is_anonymous).toBe(true)
    })
  })

  it("clamps the limit and hides activity from non-members", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(rahul).query(SQL.activity, [seed.rahulWedding, 3])).rows).toHaveLength(3)
      expect((await tx.as(rahul).query(SQL.activity, [seed.rahulWedding, 0])).rows).toHaveLength(1)
      expect((await tx.as(aisha).query(SQL.activity, [seed.rahulWedding, 10])).rows).toHaveLength(0)
    })
  })
})

describe("reordering the wishlist", () => {
  const order = (tx: Parameters<Parameters<typeof transaction>[0]>[0]) =>
    tx
      .sql(
        "select id from public.wishlist_items where wedding_id = $1 and id = any($2::uuid[]) order by sort_order",
        [seed.rahulWedding, [seed.singapore, seed.firstHome, seed.coffee]]
      )
      .then((result) => result.rows.map((row) => row.id))

  it("applies a new order atomically for members", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx
        .as(priya)
        .query(SQL.reorder, [seed.rahulWedding, [seed.coffee, seed.singapore, seed.firstHome]])
      expect(rows[0].updated).toBe(3)
      expect(await order(tx)).toEqual([seed.coffee, seed.singapore, seed.firstHome])
    })
  })

  it("changes nothing when any id is foreign, unknown or duplicated", async () => {
    await transaction(async (tx) => {
      const before = await order(tx)

      const foreign = await tx.sql(
        "select id from public.wishlist_items where wedding_id = $1 limit 1",
        [seed.aishaWedding]
      )
      const mixed = await tx
        .as(rahul)
        .fails(SQL.reorder, [seed.rahulWedding, [seed.coffee, foreign.rows[0].id]])
      expect(mixed.code).toBe("P0002")

      const duplicated = await tx
        .as(rahul)
        .fails(SQL.reorder, [seed.rahulWedding, [seed.coffee, seed.coffee]])
      expect(duplicated.code).toBe("22023")

      const empty = await tx.as(rahul).fails(SQL.reorder, [seed.rahulWedding, []])
      expect(empty.code).toBe("22023")

      expect(await order(tx)).toEqual(before)
    })
  })

  it("never lets another couple reorder a wedding", async () => {
    await transaction(async (tx) => {
      const error = await tx.as(aisha).fails(SQL.reorder, [seed.rahulWedding, [seed.coffee]])
      expect(error.code).toBe("P0002")
      const guest = await tx.as(anon).fails(SQL.reorder, [seed.rahulWedding, [seed.coffee]])
      expect(guest.code).toBe(PG.insufficientPrivilege)
    })
  })
})

describe("slug suggestions", () => {
  it("returns the first candidate that is valid, unreserved and unused", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx
        .as(aisha)
        .query(SQL.firstSlug, [["rahul-priya-demo", "dashboard", "Bad Slug", "aisha-kabir-2027"]])
      expect(rows[0].slug).toBe("aisha-kabir-2027")
    })
  })

  it("returns null when nothing is available and refuses oversized lists and guests", async () => {
    await transaction(async (tx) => {
      const none = await tx.as(aisha).query(SQL.firstSlug, [["rahul-priya-demo", "admin"]])
      expect(none.rows[0].slug).toBeNull()

      const many = Array.from({ length: 21 }, (_, index) => `free-slug-${index}`)
      expect((await tx.as(aisha).query(SQL.firstSlug, [many])).rows[0].slug).toBeNull()

      const error = await tx.as(anon).fails(SQL.firstSlug, [["free-slug"]])
      expect(error.code).toBe(PG.insufficientPrivilege)
    })
  })
})
