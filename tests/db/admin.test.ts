import { describe, expect, it } from "vitest"

import { anon, PG, seed, service, transaction, user } from "./helpers"

/**
 * Phase 7: admin roles, overview, searches, audited decisions, guest reports and the email delivery log.
 * The seed's only admin is admin.demo@example.com (role "admin"); every seeded payment is a test row.
 */

const admin = user(seed.admin)
const rahul = user(seed.rahul)
const aisha = user(seed.aisha)

describe("admin access", () => {
  it("is refused to couples and guests", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(rahul).fails("select * from public.admin_overview()")).code).toBe(
        PG.insufficientPrivilege
      )
      expect((await tx.as(anon).fails("select * from public.admin_overview()")).code).toBe(
        PG.insufficientPrivilege
      )
      expect(
        (
          await tx
            .as(rahul)
            .fails("select public.admin_set_wedding_suspension($1, true, 'spam')", [
              seed.aishaWedding,
            ])
        ).code
      ).toBe(PG.insufficientPrivilege)
    })
  })

  it("stops working the moment an admin account is suspended", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.profiles set status = 'suspended', suspended_at = now() where id = $1",
        [seed.admin]
      )
      expect((await tx.as(admin).fails("select * from public.admin_overview()")).code).toBe(
        PG.insufficientPrivilege
      )
    })
  })

  it("gives support staff read access and report review, but not suspensions", async () => {
    await transaction(async (tx) => {
      const supportId = await tx.createUser({ email: "support@example.com", fullName: "Support" })
      await tx.sql("insert into public.admin_users (user_id, role) values ($1, 'support')", [
        supportId,
      ])
      const support = user(supportId)
      expect(
        (await tx.as(support).query("select * from public.admin_overview()")).rows
      ).toHaveLength(1)
      const error = await tx
        .as(support)
        .fails("select public.admin_set_user_suspension($1, true, 'abuse')", [seed.aisha])
      expect(error.code).toBe(PG.insufficientPrivilege)
    })
  })
})

describe("admin overview", () => {
  it("counts the platform and excludes test money", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(admin).query("select * from public.admin_overview()")
      expect(rows[0]).toMatchObject({
        total_users: 4,
        total_weddings: 2,
        published_weddings: 1,
        verified_volume: "0",
        verified_contributions: 0,
        pending_payments: 0,
        active_reservations: 1,
        open_reports: 0,
      })

      // A real (non-test) verified contribution shows up in the money figures.
      await tx.sql(
        `insert into public.contributions (wishlist_item_id, guest_name, guest_email, amount, status, paid_at, is_test)
         values ($1, 'Real Guest', 'real@example.com', 250000, 'paid', now(), false)`,
        [seed.firstHome]
      )
      const after = await tx
        .as(admin)
        .query("select verified_volume, verified_contributions from public.admin_overview()")
      expect(after.rows[0]).toMatchObject({ verified_volume: "250000", verified_contributions: 1 })
    })
  })
})

describe("admin searches", () => {
  it("finds users by part of their email or name, treating wildcards literally", async () => {
    await transaction(async (tx) => {
      const search =
        "select email, wedding_count, admin_role, total_count from public.admin_search_users($1, $2, 25, 0)"
      const { rows } = await tx.as(admin).query(search, ["priya.demo", null])
      expect(rows).toEqual([
        expect.objectContaining({
          email: "priya.demo@example.com",
          wedding_count: 1,
          total_count: "1",
        }),
      ])
      expect((await tx.as(admin).query(search, ["%", null])).rows).toHaveLength(0)
      expect((await tx.as(admin).query(search, ["", null])).rows).toHaveLength(4)
      const admins = await tx.as(admin).query(search, ["admin.demo", null])
      expect(admins.rows[0].admin_role).toBe("admin")
    })
  })

  it("filters weddings by state", async () => {
    await transaction(async (tx) => {
      const search = "select slug from public.admin_search_weddings($1, $2, 25, 0)"
      expect((await tx.as(admin).query(search, ["", "draft"])).rows.map((row) => row.slug)).toEqual(
        ["aisha-kabir-demo"]
      )
      expect(
        (await tx.as(admin).query(search, ["rahul", null])).rows.map((row) => row.slug)
      ).toEqual(["rahul-priya-demo"])
    })
  })

  it("finds payments by provider reference or guest email", async () => {
    await transaction(async (tx) => {
      const search =
        "select provider_order_id, guest_email from public.admin_search_payments($1, $2, $3, 25, 0)"
      const byOrder = await tx.as(admin).query(search, ["test_order_demo_001", null, true])
      expect(byOrder.rows).toEqual([
        expect.objectContaining({
          provider_order_id: "test_order_demo_001",
          guest_email: "ananya.demo@example.com",
        }),
      ])
      const byEmail = await tx.as(admin).query(search, ["ANANYA.demo@example.com", null, true])
      expect(byEmail.rows).toHaveLength(2)
      expect(
        (await tx.as(admin).query(search, ["test_refund_demo_006", null, true])).rows
      ).toHaveLength(1)
      // Test rows are hidden unless asked for.
      expect((await tx.as(admin).query(search, ["", null, false])).rows).toHaveLength(0)
    })
  })
})

describe("admin decisions are applied and audited together", () => {
  it("suspends and restores an account, with a reason, never the admin themselves", async () => {
    await transaction(async (tx) => {
      const suspend = "select public.admin_set_user_suspension($1, $2, $3) as outcome"
      expect(
        (await tx.as(admin).query(suspend, [seed.aisha, true, "Fraudulent page"])).rows[0].outcome
      ).toBe("applied")
      expect((await tx.as(admin).query(suspend, [seed.aisha, true, "Again"])).rows[0].outcome).toBe(
        "duplicate"
      )
      expect((await tx.as(admin).query(suspend, [seed.admin, true, "Oops"])).rows[0].outcome).toBe(
        "not_allowed"
      )
      expect((await tx.as(admin).fails(suspend, [seed.rahul, true, ""])).code).toBe("22023")

      const profile = await tx.sql(
        "select status, suspension_reason from public.profiles where id = $1",
        [seed.aisha]
      )
      expect(profile.rows[0]).toEqual({ status: "suspended", suspension_reason: "Fraudulent page" })
      // The suspended couple immediately loses access to their own wedding data.
      expect(
        (
          await tx
            .as(aisha)
            .query("select * from public.get_wedding_stats($1)", [seed.aishaWedding])
        ).rows
      ).toHaveLength(0)

      expect((await tx.as(admin).query(suspend, [seed.aisha, false, null])).rows[0].outcome).toBe(
        "applied"
      )
      const log = await tx.sql(
        "select action, reason, admin_id from public.admin_actions where target_id = $1 order by created_at, action desc",
        [seed.aisha]
      )
      expect(log.rows.map((row) => row.action).sort()).toEqual(["user.restore", "user.suspend"])
      expect(log.rows.every((row) => row.admin_id === seed.admin)).toBe(true)
    })
  })

  it("suspends a wedding page, hiding it from guests until restored", async () => {
    await transaction(async (tx) => {
      const sql = "select public.admin_set_wedding_suspension($1, $2, $3) as outcome"
      expect(
        (await tx.as(admin).query(sql, [seed.rahulWedding, true, "Reported as spam"])).rows[0]
          .outcome
      ).toBe("applied")
      const page = "select id from public.get_public_wedding('rahul-priya-demo')"
      expect((await tx.as(anon).query(page)).rows).toHaveLength(0)
      await tx.as(admin).query(sql, [seed.rahulWedding, false, null])
      expect((await tx.as(anon).query(page)).rows).toHaveLength(1)
      const log = await tx.sql(
        "select count(*)::int as n from public.admin_actions where target_type = 'wedding'"
      )
      expect(log.rows[0].n).toBe(2)
    })
  })

  it("takes guest reports for live pages only and records the review decision", async () => {
    await transaction(async (tx) => {
      const submit = "select public.submit_wedding_report($1, $2, $3, $4) as id"
      expect((await tx.as(anon).fails(submit, ["rahul-priya-demo", "spam", "x", null])).code).toBe(
        PG.insufficientPrivilege
      )
      const draft = await tx.as(service).query(submit, ["aisha-kabir-demo", "spam", "x", null])
      expect(draft.rows[0].id).toBeNull()

      const { rows } = await tx
        .as(service)
        .query(submit, [
          "rahul-priya-demo",
          "impersonation",
          "Not the real couple",
          "Reporter@Example.com",
        ])
      const reportId = rows[0].id as string
      const stored = await tx.sql(
        "select status, reporter_email from public.reports where id = $1",
        [reportId]
      )
      expect(stored.rows[0]).toEqual({ status: "open", reporter_email: "reporter@example.com" })

      const review = "select public.admin_review_report($1, $2, $3) as outcome"
      expect((await tx.as(admin).fails(review, [reportId, "dismissed", ""])).code).toBe("22023")
      expect(
        (await tx.as(admin).query(review, [reportId, "dismissed", "Verified with the couple"]))
          .rows[0].outcome
      ).toBe("applied")
      const after = await tx.sql(
        "select status, reviewed_by, resolution_notes from public.reports where id = $1",
        [reportId]
      )
      expect(after.rows[0]).toEqual({
        status: "dismissed",
        reviewed_by: seed.admin,
        resolution_notes: "Verified with the couple",
      })
    })
  })

  it("creates and updates categories with an audit trail", async () => {
    await transaction(async (tx) => {
      const save = "select public.admin_save_category($1, $2, $3, $4, $5) as id"
      const created = await tx.as(admin).query(save, [null, "charity", "Charity", 70, true])
      const id = created.rows[0].id as string
      await tx.as(admin).query(save, [id, "ignored", "Giving Back", 75, false])
      const { rows } = await tx.sql(
        "select slug, name, sort_order, is_active from public.wishlist_categories where id = $1",
        [id]
      )
      expect(rows[0]).toEqual({
        slug: "charity",
        name: "Giving Back",
        sort_order: 75,
        is_active: false,
      })
      const log = await tx.sql(
        "select action from public.admin_actions where target_id = $1 order by created_at, action",
        [id]
      )
      expect(log.rows.map((row) => row.action)).toEqual(["category.create", "category.update"])
      expect((await tx.as(rahul).fails(save, [null, "x-y", "X", 1, true])).code).toBe(
        PG.insufficientPrivilege
      )
    })
  })
})

describe("email delivery log", () => {
  const CLAIM = "select public.claim_email_delivery($1, $2, $3, $4) as id"
  const FINISH = "select public.finish_email_delivery($1, $2, $3, $4)"

  it("sends each email once, and retries only failures", async () => {
    await transaction(async (tx) => {
      const args = [
        "contribution-receipt",
        "contribution:1",
        "Guest@Example.com",
        seed.rahulWedding,
      ]
      const first = (await tx.as(service).query(CLAIM, args)).rows[0].id
      expect(first).toBeTruthy()
      // A duplicate webhook while the first send is in flight gets nothing to do.
      expect((await tx.as(service).query(CLAIM, args)).rows[0].id).toBeNull()

      await tx.as(service).query(FINISH, [first, "failed", null, "Provider timeout"])
      expect((await tx.as(service).query(CLAIM, args)).rows[0].id).toBe(first)

      await tx.as(service).query(FINISH, [first, "sent", "msg_123", null])
      expect((await tx.as(service).query(CLAIM, args)).rows[0].id).toBeNull()

      const { rows } = await tx.sql(
        "select status, attempts, recipient_email, provider_message_id from public.email_deliveries where id = $1",
        [first]
      )
      expect(rows[0]).toEqual({
        status: "sent",
        attempts: 2,
        recipient_email: "guest@example.com",
        provider_message_id: "msg_123",
      })
    })
  })

  it("is readable by admins only", async () => {
    await transaction(async (tx) => {
      await tx.as(service).query(CLAIM, ["welcome", "user:1", "a@example.com", null])
      expect((await tx.as(admin).query("select 1 from public.email_deliveries")).rows).toHaveLength(
        1
      )
      expect((await tx.as(rahul).query("select 1 from public.email_deliveries")).rows).toHaveLength(
        0
      )
      expect((await tx.as(anon).fails("select 1 from public.email_deliveries")).code).toBe(
        PG.insufficientPrivilege
      )
      expect((await tx.as(rahul).fails(CLAIM, ["x", "y", "a@example.com", null])).code).toBe(
        PG.insufficientPrivilege
      )
    })
  })
})
