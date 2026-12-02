import { describe, expect, it } from "vitest"

import { PG, seed, service, transaction, user } from "./helpers"

const rahul = user(seed.rahul)
const priya = user(seed.priya)
const aisha = user(seed.aisha)
const admin = user(seed.admin)

describe("profiles", () => {
  it("creates a profile for every new auth user from sign-up metadata", async () => {
    await transaction(async (tx) => {
      const id = await tx.createUser({
        email: "new.couple@example.com",
        fullName: "  Zoya Ahmed  ",
      })
      const { rows } = await tx.sql(
        "select email, full_name, status from public.profiles where id = $1",
        [id]
      )
      expect(rows[0]).toEqual({
        email: "new.couple@example.com",
        full_name: "Zoya Ahmed",
        status: "active",
      })
    })
  })

  it("lets users read their own profile and their partner's, but not strangers'", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(rahul).query("select id from public.profiles order by email")
      expect(rows.map((row) => row.id).sort()).toEqual([seed.priya, seed.rahul].sort())

      const stranger = await tx
        .as(aisha)
        .query("select id from public.profiles where id = $1", [seed.rahul])
      expect(stranger.rows).toHaveLength(0)
    })
  })

  it("allows editing name/phone but never status or another user's profile", async () => {
    await transaction(async (tx) => {
      await tx
        .as(rahul)
        .query("update public.profiles set full_name = 'Rahul S.' where id = $1", [seed.rahul])
      expect(
        (await tx.sql("select full_name from public.profiles where id = $1", [seed.rahul])).rows[0]
          .full_name
      ).toBe("Rahul S.")

      const statusError = await tx
        .as(rahul)
        .fails("update public.profiles set status = 'active' where id = $1", [seed.rahul])
      expect(statusError.code).toBe(PG.insufficientPrivilege)

      const other = await tx
        .as(aisha)
        .query("update public.profiles set full_name = 'Hacked' where id = $1", [seed.rahul])
      expect(other.rowCount).toBe(0)
    })
  })
})

describe("weddings", () => {
  it("creates a draft wedding with the creator as owner member", async () => {
    await transaction(async (tx) => {
      const id = await tx.createUser({ email: "zoya@example.com" })
      const { rows } = await tx
        .as(user(id))
        .query(
          "insert into public.weddings (owner_id, partner_one_name, partner_two_name, slug) values ($1, 'Zoya', 'Imran', 'zoya-imran') returning id, status, is_public",
          [id]
        )
      expect(rows[0]).toMatchObject({ status: "draft", is_public: false })
      const members = await tx.sql(
        "select user_id, role from public.wedding_members where wedding_id = $1",
        [rows[0].id]
      )
      expect(members.rows).toEqual([{ user_id: id, role: "owner" }])
    })
  })

  it("prevents creating a wedding for someone else or creating it already published", async () => {
    await transaction(async (tx) => {
      const forOther = await tx
        .as(aisha)
        .fails(
          "insert into public.weddings (owner_id, partner_one_name, partner_two_name, slug) values ($1, 'A', 'B', 'not-mine')",
          [seed.rahul]
        )
      expect(forOther.message).toMatch(/row-level security/)

      const published = await tx
        .as(aisha)
        .fails(
          "insert into public.weddings (owner_id, partner_one_name, partner_two_name, slug, status) values ($1, 'A', 'B', 'pre-published', 'published')",
          [seed.aisha]
        )
      expect(published.code).toBe(PG.insufficientPrivilege)
    })
  })

  it("isolates couples: no reading or editing another couple's wedding", async () => {
    await transaction(async (tx) => {
      expect(
        (await tx.as(aisha).query("select id from public.weddings")).rows.map((row) => row.id)
      ).toEqual([seed.aishaWedding])
      const update = await tx
        .as(aisha)
        .query("update public.weddings set story = 'x' where id = $1", [seed.rahulWedding])
      expect(update.rowCount).toBe(0)
      const del = await tx
        .as(aisha)
        .query("delete from public.weddings where id = $1", [seed.rahulWedding])
      expect(del.rowCount).toBe(0)
    })
  })

  it("lets partners manage the wedding but never ownership or suspension fields", async () => {
    await transaction(async (tx) => {
      const ok = await tx
        .as(priya)
        .query("update public.weddings set story = 'Updated by Priya' where id = $1", [
          seed.rahulWedding,
        ])
      expect(ok.rowCount).toBe(1)

      for (const assignment of ["owner_id = $2", "suspended_at = now()", "currency = 'INR'"]) {
        const error = await tx
          .as(rahul)
          .fails(
            `update public.weddings set ${assignment} where id = $1`,
            assignment.includes("$2") ? [seed.rahulWedding, seed.aisha] : [seed.rahulWedding]
          )
        expect(error.code, assignment).toBe(PG.insufficientPrivilege)
      }
    })
  })

  it("lets editors change content but not publish, unpublish or change the slug", async () => {
    await transaction(async (tx) => {
      const editorId = await tx.createUser({ email: "editor@example.com" })
      await tx.sql(
        "insert into public.wedding_members (wedding_id, user_id, role) values ($1, $2, 'editor')",
        [seed.rahulWedding, editorId]
      )
      const editor = tx.as(user(editorId))
      expect(
        (
          await editor.query("update public.weddings set story = 'Edited' where id = $1", [
            seed.rahulWedding,
          ])
        ).rowCount
      ).toBe(1)

      const unpublish = await editor.fails(
        "update public.weddings set status = 'draft' where id = $1",
        [seed.rahulWedding]
      )
      expect(unpublish.message).toMatch(/Only the couple can publish/)
      const slug = await editor.fails(
        "update public.weddings set slug = 'new-slug' where id = $1",
        [seed.rahulWedding]
      )
      expect(slug.code).toBe(PG.insufficientPrivilege)
    })
  })

  it("stamps published_at when a wedding is first published", async () => {
    await transaction(async (tx) => {
      await tx
        .as(aisha)
        .query("update public.weddings set status = 'published', is_public = true where id = $1", [
          seed.aishaWedding,
        ])
      const { rows } = await tx.sql("select published_at from public.weddings where id = $1", [
        seed.aishaWedding,
      ])
      expect(rows[0].published_at).toBeInstanceOf(Date)
    })
  })

  it("enforces unique, well-formed, non-reserved slugs", async () => {
    await transaction(async (tx) => {
      const insert = (slug: string) =>
        tx
          .as(aisha)
          .fails(
            "insert into public.weddings (owner_id, partner_one_name, partner_two_name, slug) values ($1, 'A', 'B', $2)",
            [seed.aisha, slug]
          )
      expect((await insert("rahul-priya-demo")).code).toBe(PG.uniqueViolation)
      expect((await insert("Bad Slug!")).code).toBe(PG.checkViolation)
      expect((await insert("ab")).code).toBe(PG.checkViolation)
      expect((await insert("admin")).code).toBe(PG.checkViolation)
      expect((await insert("dashboard")).code).toBe(PG.checkViolation)
    })
  })

  it("reports slug availability to signed-in users", async () => {
    await transaction(async (tx) => {
      const check = async (slug: string) =>
        (await tx.as(aisha).query("select public.is_slug_available($1) as ok", [slug])).rows[0].ok
      expect(await check("rahul-priya-demo")).toBe(false)
      expect(await check("admin")).toBe(false)
      expect(await check("Not Valid")).toBe(false)
      expect(await check("aisha-kabir-2027")).toBe(true)
    })
  })

  it("only lets owners delete draft weddings", async () => {
    await transaction(async (tx) => {
      expect(
        (await tx.as(rahul).query("delete from public.weddings where id = $1", [seed.rahulWedding]))
          .rowCount
      ).toBe(0)
      expect(
        (await tx.as(aisha).query("delete from public.weddings where id = $1", [seed.aishaWedding]))
          .rowCount
      ).toBe(1)
    })
  })
})

describe("wishlist items", () => {
  const insertItem =
    "insert into public.wishlist_items (wedding_id, item_type, title, target_amount, product_price, external_url) values ($1, $2, $3, $4, $5, $6) returning id"

  it("lets members create cash dreams and physical gifts", async () => {
    await transaction(async (tx) => {
      const dream = await tx
        .as(priya)
        .query(insertItem, [seed.rahulWedding, "cash", "Kerala trip", 6000000, null, null])
      expect(dream.rows).toHaveLength(1)
      const gift = await tx
        .as(rahul)
        .query(insertItem, [
          seed.rahulWedding,
          "physical",
          "Air fryer",
          null,
          899900,
          "https://www.example.com/air-fryer",
        ])
      expect(gift.rows).toHaveLength(1)
    })
  })

  it("rejects invalid amounts and inconsistent item types", async () => {
    await transaction(async (tx) => {
      const attempt = (args: unknown[]) =>
        tx.as(rahul).fails(insertItem, [seed.rahulWedding, ...args])
      expect((await attempt(["cash", "Zero", 0, null, null])).code).toBe(PG.checkViolation)
      expect((await attempt(["cash", "Negative", -100, null, null])).code).toBe(PG.checkViolation)
      expect((await attempt(["cash", "No target", null, null, null])).code).toBe(PG.checkViolation)
      expect((await attempt(["cash", "Cash with price", 1000, 1000, null])).code).toBe(
        PG.checkViolation
      )
      expect((await attempt(["physical", "No price", null, null, null])).code).toBe(
        PG.checkViolation
      )
      expect(
        (await attempt(["physical", "Insecure link", null, 1000, "http://shop.example.com"])).code
      ).toBe(PG.checkViolation)
      expect((await attempt(["cash", " ", 1000, null, null])).code).toBe(PG.checkViolation)
    })
  })

  it("blocks other couples from adding to or reading a wedding's wishlist", async () => {
    await transaction(async (tx) => {
      const error = await tx
        .as(aisha)
        .fails(insertItem, [seed.rahulWedding, "cash", "Sneaky", 1000, null, null])
      expect(error.message).toMatch(/row-level security/)
      expect(
        (
          await tx
            .as(aisha)
            .query("select 1 from public.wishlist_items where wedding_id = $1", [seed.rahulWedding])
        ).rows
      ).toHaveLength(0)
    })
  })

  it("never lets an item move to another wedding", async () => {
    await transaction(async (tx) => {
      const error = await tx
        .as(rahul)
        .fails("update public.wishlist_items set wedding_id = $1 where id = $2", [
          seed.aishaWedding,
          seed.singapore,
        ])
      expect(error.code).toBe(PG.insufficientPrivilege)
    })
  })

  it("archives instead of deleting items with financial or reservation history", async () => {
    await transaction(async (tx) => {
      const withHistory = await tx
        .as(rahul)
        .fails("delete from public.wishlist_items where id = $1", [seed.singapore])
      expect(withHistory.message).toMatch(/archive it instead/)
      const reserved = await tx
        .as(rahul)
        .fails("delete from public.wishlist_items where id = $1", [seed.coffee])
      expect(reserved.message).toMatch(/archive it instead/)

      const fresh = await tx
        .as(rahul)
        .query(insertItem, [seed.rahulWedding, "cash", "Temporary", 1000, null, null])
      const deleted = await tx
        .as(rahul)
        .query("delete from public.wishlist_items where id = $1", [fresh.rows[0].id])
      expect(deleted.rowCount).toBe(1)
    })
  })

  it("denies access to suspended accounts", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.profiles set status = 'suspended', suspended_at = now() where id = $1",
        [seed.rahul]
      )
      expect((await tx.as(rahul).query("select 1 from public.wishlist_items")).rows).toHaveLength(0)
    })
  })
})

describe("contributions and payments", () => {
  it("shows a couple their own contributions only", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(rahul).query("select 1 from public.contributions")).rows).toHaveLength(12)
      expect((await tx.as(priya).query("select 1 from public.contributions")).rows).toHaveLength(12)
      expect((await tx.as(aisha).query("select 1 from public.contributions")).rows).toHaveLength(0)
    })
  })

  it("never lets signed-in users create, edit or delete contributions directly", async () => {
    await transaction(async (tx) => {
      const insert = await tx
        .as(rahul)
        .fails(
          "insert into public.contributions (wishlist_item_id, guest_name, guest_email, amount) values ($1, 'Me', 'me@example.com', 100)",
          [seed.singapore]
        )
      expect(insert.code).toBe(PG.insufficientPrivilege)
      const update = await tx
        .as(rahul)
        .fails("update public.contributions set status = 'paid' where id = $1", [
          seed.paidContribution,
        ])
      expect(update.code).toBe(PG.insufficientPrivilege)
    })
  })

  it("derives wedding_id from the item instead of trusting input", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx
        .as(service)
        .query(
          "insert into public.contributions (wishlist_item_id, wedding_id, guest_name, guest_email, amount, is_test) values ($1, $2, 'Guest', 'g@example.com', 10100, true) returning wedding_id",
          [seed.singapore, seed.aishaWedding]
        )
      expect(rows[0].wedding_id).toBe(seed.rahulWedding)
    })
  })

  it("keeps financial records permanent and amounts immutable, even for the service role", async () => {
    await transaction(async (tx) => {
      const server = tx.as(service)
      expect(
        (
          await server.fails("delete from public.contributions where id = $1", [
            seed.paidContribution,
          ])
        ).message
      ).toMatch(/not allowed/)
      expect((await server.fails("delete from public.payments")).message).toMatch(/not allowed/)
      expect((await server.fails("delete from public.refunds")).message).toMatch(/not allowed/)
      expect((await server.fails("delete from public.payment_events")).message).toMatch(
        /not allowed/
      )
      expect(
        (
          await server.fails("update public.contributions set amount = 1 where id = $1", [
            seed.paidContribution,
          ])
        ).message
      ).toMatch(/immutable/)
      expect((await server.fails("update public.payments set amount = 1")).message).toMatch(
        /immutable/
      )
    })
  })

  it("rejects refunds larger than the contribution", async () => {
    await transaction(async (tx) => {
      const error = await tx
        .as(service)
        .fails("update public.contributions set refunded_amount = amount + 1 where id = $1", [
          seed.paidContribution,
        ])
      expect(error.code).toBe(PG.checkViolation)
    })
  })

  it("restricts payments, refunds and raw webhook events to administrators", async () => {
    await transaction(async (tx) => {
      for (const table of ["payments", "payment_status_history", "payment_events", "refunds"]) {
        expect(
          (await tx.as(rahul).query(`select 1 from public.${table}`)).rows,
          table
        ).toHaveLength(0)
        expect(
          (await tx.as(admin).query(`select 1 from public.${table}`)).rows.length,
          table
        ).toBeGreaterThan(0)
      }
    })
  })

  it("records every payment status change with its source", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.sql<{ id: string }>(
        "select p.id from public.payments p join public.contributions c on c.id = p.contribution_id where c.status = 'pending'"
      )
      await tx.sql("select set_config('everafter.status_source', 'webhook', true)")
      await tx.sql("select set_config('everafter.provider_event_id', 'evt_123', true)")
      await tx
        .as(service)
        .query("update public.payments set status = 'failed' where id = $1", [rows[0].id])
      const history = await tx.sql(
        "select from_status, to_status, source, provider_event_id from public.payment_status_history where payment_id = $1 order by created_at, to_status",
        [rows[0].id]
      )
      expect(history.rows).toContainEqual({
        from_status: "created",
        to_status: "failed",
        source: "webhook",
        provider_event_id: "evt_123",
      })
    })
  })

  it("keeps the payment audit trail append-only", async () => {
    await transaction(async (tx) => {
      expect(
        (await tx.as(service).fails("update public.payment_status_history set source = 'admin'"))
          .message
      ).toMatch(/append-only/)
      expect(
        (await tx.as(service).fails("delete from public.payment_status_history")).message
      ).toMatch(/append-only/)
    })
  })

  it("stores each provider webhook event once (idempotency key)", async () => {
    await transaction(async (tx) => {
      const error = await tx
        .as(service)
        .fails(
          "insert into public.payment_events (provider, provider_event_id, event_type, payload) values ('test', 'test_evt_demo_001', 'payment.captured', '{}')"
        )
      expect(error.code).toBe(PG.uniqueViolation)
    })
  })

  it("flags every test-provider payment as a test transaction", async () => {
    await transaction(async (tx) => {
      const error = await tx
        .as(service)
        .fails(
          "insert into public.payments (contribution_id, provider, provider_order_id, amount, is_test) values ($1, 'test', 'test_order_x', 100, false)",
          [seed.paidContribution]
        )
      expect(error.code).toBe(PG.checkViolation)
    })
  })
})

describe("gift reservations", () => {
  const reserve =
    "insert into public.gift_reservations (wishlist_item_id, guest_name, guest_email, reservation_token_hash) values ($1, 'Guest', 'guest@example.com', encode(extensions.digest($2, 'sha256'), 'hex'))"

  it("prevents two active reservations for the same gift", async () => {
    await transaction(async (tx) => {
      const error = await tx.as(service).fails(reserve, [seed.coffee, "second-token"])
      expect(error.code).toBe(PG.uniqueViolation)
    })
  })

  it("frees the gift once the reservation is cancelled", async () => {
    await transaction(async (tx) => {
      await tx
        .as(service)
        .query("update public.gift_reservations set status = 'cancelled', cancelled_at = now()")
      const { rowCount } = await tx.as(service).query(reserve, [seed.coffee, "new-token"])
      expect(rowCount).toBe(1)
    })
  })

  it("only allows reservations for reservable physical gifts", async () => {
    await transaction(async (tx) => {
      const error = await tx.as(service).fails(reserve, [seed.singapore, "token"])
      expect(error.message).toMatch(/cannot be reserved/)
    })
  })

  it("shows couples who reserved but never the token hash; guests have no direct access", async () => {
    await transaction(async (tx) => {
      const visible = await tx
        .as(rahul)
        .query("select guest_name, status from public.gift_reservations")
      expect(visible.rows).toEqual([{ guest_name: "Farah Ali (Demo)", status: "reserved" }])

      const hash = await tx
        .as(rahul)
        .fails("select reservation_token_hash from public.gift_reservations")
      expect(hash.code).toBe(PG.insufficientPrivilege)
      expect(
        (await tx.as(aisha).query("select guest_name from public.gift_reservations")).rows
      ).toHaveLength(0)
    })
  })
})

describe("administration", () => {
  it("never lets users grant themselves admin rights", async () => {
    await transaction(async (tx) => {
      const error = await tx
        .as(rahul)
        .fails("insert into public.admin_users (user_id) values ($1)", [seed.rahul])
      expect(error.code).toBe(PG.insufficientPrivilege)
    })
  })

  it("gives admins platform-wide read access, and revokes it when suspended", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(admin).query("select 1 from public.weddings")).rows).toHaveLength(2)
      await tx.sql(
        "update public.profiles set status = 'suspended', suspended_at = now() where id = $1",
        [seed.admin]
      )
      expect((await tx.as(admin).query("select 1 from public.weddings")).rows).toHaveLength(0)
    })
  })

  it("keeps the admin decision log append-only", async () => {
    await transaction(async (tx) => {
      await tx
        .as(service)
        .query(
          "insert into public.admin_actions (admin_id, action, target_type, target_id, reason) values ($1, 'suspend_wedding', 'wedding', $2, 'test')",
          [seed.admin, seed.aishaWedding]
        )
      expect((await tx.as(service).fails("delete from public.admin_actions")).message).toMatch(
        /append-only/
      )
    })
  })

  it("lets only admins read reports", async () => {
    await transaction(async (tx) => {
      await tx.sql("insert into public.reports (wedding_id, reason) values ($1, 'spam')", [
        seed.rahulWedding,
      ])
      expect((await tx.as(rahul).query("select 1 from public.reports")).rows).toHaveLength(0)
      expect((await tx.as(admin).query("select 1 from public.reports")).rows).toHaveLength(1)
    })
  })
})

describe("notifications", () => {
  it("are private to their recipient, who may only mark them read", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(rahul).query("select 1 from public.notifications")).rows).toHaveLength(2)
      expect((await tx.as(priya).query("select 1 from public.notifications")).rows).toHaveLength(0)
      expect(
        (await tx.as(rahul).query("update public.notifications set is_read = true")).rowCount
      ).toBe(2)
      expect((await tx.as(rahul).fails("update public.notifications set title = 'x'")).code).toBe(
        PG.insufficientPrivilege
      )
    })
  })
})

describe("storage policies", () => {
  const upload = "insert into storage.objects (bucket_id, name) values ('wedding-media', $1)"

  it("lets members upload only into their own wedding's folder", async () => {
    await transaction(async (tx) => {
      expect(
        (await tx.as(priya).query(upload, [`weddings/${seed.rahulWedding}/cover.jpg`])).rowCount
      ).toBe(1)
      expect(
        (await tx.as(aisha).fails(upload, [`weddings/${seed.rahulWedding}/evil.jpg`])).message
      ).toMatch(/row-level security/)
      expect((await tx.as(rahul).fails(upload, ["weddings/not-a-uuid/x.jpg"])).message).toMatch(
        /row-level security/
      )
      expect((await tx.as(rahul).fails(upload, ["anywhere/x.jpg"])).message).toMatch(
        /row-level security/
      )
    })
  })

  it("lets users manage only their own profile-photo folder", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(rahul).query(upload, [`users/${seed.rahul}/avatar.jpg`])).rowCount).toBe(
        1
      )
      expect(
        (await tx.as(rahul).fails(upload, [`users/${seed.priya}/avatar.jpg`])).message
      ).toMatch(/row-level security/)
    })
  })
})

describe("rate limiting", () => {
  it("allows calls up to the limit within a window, then blocks", async () => {
    await transaction(async (tx) => {
      const call = async () =>
        (await tx.as(service).query("select public.check_rate_limit('test-key', 2, 60) as allowed"))
          .rows[0].allowed
      expect([await call(), await call(), await call()]).toEqual([true, true, false])
    })
  })

  it("cannot be called by signed-in users", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(rahul).fails("select public.check_rate_limit('k', 1, 60)")).code).toBe(
        PG.insufficientPrivilege
      )
    })
  })
})
