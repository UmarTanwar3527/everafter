import { createHash, randomUUID } from "node:crypto"

import { describe, expect, it } from "vitest"

import { anon, PG, seed, service, transaction, user, type Tx } from "./helpers"

/**
 * Phases 4–5: guest reads (item lookup, contribution limits, blessings wall, sitemap) and the money
 * functions (pending contributions, payment updates, refunds, webhook events, receipts).
 *
 * Seed figures ("Rahul & Priya"): Singapore target ₹1,50,000 with ₹23,103 verified and a live ₹1,001
 * pending checkout; First Home ₹5,00,000 with ₹72,000; Living Room fully funded; Dream Vacation
 * ₹1,00,000 with ₹2,501; the Coffee Machine is a reserved physical gift that does not take cash.
 */

const rahul = user(seed.rahul)
const aisha = user(seed.aisha)
const dreamVacation = "c0000000-0000-4000-8000-000000000005"

const hash = (token: string) => createHash("sha256").update(token).digest("hex")

const CREATE = `select * from public.create_pending_contribution($1, $2, $3, $4, $5, $6, $7, $8, $9)`
const ATTACH = `select public.attach_payment_order($1, $2, $3, $4) as payment_id`
const UPDATE = `select * from public.record_payment_update($1, $2, $3, $4, $5, $6, $7, $8, $9)`
const REFUND = `select * from public.record_refund($1, $2, $3, $4, $5, $6, $7, $8, $9)`
const LIMITS = `select * from public.get_contribution_limits($1)`

interface Created {
  outcome: string
  contribution_id: string | null
  min_amount: string | null
  max_amount: string | null
}

async function contribute(
  tx: Tx,
  itemId: string,
  amount: number,
  options: { anonymous?: boolean; token?: string; name?: string } = {}
): Promise<Created> {
  const { rows } = await tx
    .as(service)
    .query<Created>(CREATE, [
      randomUUID(),
      itemId,
      amount,
      options.name ?? "Test Guest",
      "  Guest@Example.COM ",
      "Congratulations!",
      options.anonymous ?? false,
      options.token ? hash(options.token) : null,
      true,
    ])
  return rows[0]
}

/** Creates a pending contribution with a provider order and returns its ids. */
async function checkout(tx: Tx, itemId: string, amount: number, orderId: string) {
  const created = await contribute(tx, itemId, amount, { token: orderId })
  expect(created.outcome).toBe("created")
  const contributionId = created.contribution_id as string
  await tx.as(service).query(ATTACH, [contributionId, "razorpay", orderId, true])
  return contributionId
}

async function pay(
  tx: Tx,
  orderId: string,
  status: "authorized" | "captured" | "failed",
  amount: number | null,
  eventId = `evt_${orderId}_${status}`
) {
  const { rows } = await tx
    .as(service)
    .query(UPDATE, [
      "razorpay",
      orderId,
      `pay_${orderId}`,
      status,
      amount,
      "upi",
      status === "failed" ? "Bank declined" : null,
      "webhook",
      eventId,
    ])
  return rows[0]
}

describe("guest item lookup", () => {
  it("resolves a public item to its wedding's address", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx
        .as(anon)
        .query("select public.get_public_item_slug($1) as slug", [seed.singapore])
      expect(rows[0].slug).toBe("rahul-priya-demo")
    })
  })

  it("reveals nothing for hidden items or draft weddings", async () => {
    await transaction(async (tx) => {
      const hidden = await tx.sql(
        "select id from public.wishlist_items where title = 'Surprise for Priya (hidden)'"
      )
      const goa = await tx.sql("select id from public.wishlist_items where title = 'Goa Honeymoon'")
      for (const id of [
        hidden.rows[0].id,
        goa.rows[0].id,
        "00000000-0000-4000-8000-000000000000",
      ]) {
        const { rows } = await tx
          .as(anon)
          .query("select public.get_public_item_slug($1) as slug", [id])
        expect(rows[0].slug).toBeNull()
      }
    })
  })
})

describe("contribution limits", () => {
  it("caps a dream at what remains after verified money and live checkouts", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(anon).query(LIMITS, [seed.singapore])
      // ₹1,50,000 − ₹23,103 verified − ₹1,001 pending = ₹1,25,896
      expect(rows[0]).toMatchObject({
        accepts: true,
        reason: null,
        min_amount: "10100",
        max_amount: "12589600",
      })
    })
  })

  it("uses the wedding's maximum when more than that remains", async () => {
    await transaction(async (tx) => {
      await tx.sql("update public.weddings set max_contribution = 2000000 where id = $1", [
        seed.rahulWedding,
      ])
      const { rows } = await tx.as(anon).query(LIMITS, [seed.firstHome])
      expect(rows[0]).toMatchObject({ accepts: true, max_amount: "2000000" })
    })
  })

  it("explains why an item does not take contributions", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(anon).query(LIMITS, [seed.livingRoom])).rows[0]).toMatchObject({
        accepts: false,
        reason: "fully_funded",
      })
      expect((await tx.as(anon).query(LIMITS, [seed.coffee])).rows[0]).toMatchObject({
        accepts: false,
        reason: "closed",
      })
      await tx.sql("update public.wishlist_items set status = 'inactive' where id = $1", [
        seed.singapore,
      ])
      expect((await tx.as(anon).query(LIMITS, [seed.singapore])).rows[0].reason).toBe("closed")
      const goa = await tx.sql("select id from public.wishlist_items where title = 'Goa Honeymoon'")
      expect((await tx.as(anon).query(LIMITS, [goa.rows[0].id])).rows[0].reason).toBe(
        "item_unavailable"
      )
    })
  })

  it("lowers the minimum so the last rupees of a dream can always be given", async () => {
    await transaction(async (tx) => {
      await tx.sql("update public.wishlist_items set target_amount = 255000 where id = $1", [
        dreamVacation,
      ])
      // ₹2,550 target − ₹2,501 raised = ₹49 left, below the ₹101 minimum.
      expect((await tx.as(anon).query(LIMITS, [dreamVacation])).rows[0]).toMatchObject({
        accepts: true,
        min_amount: "4900",
        max_amount: "4900",
      })
    })
  })

  it("has no cap when the couple allows overfunding", async () => {
    await transaction(async (tx) => {
      await tx.sql("update public.wishlist_items set allow_overfunding = true where id = $1", [
        seed.livingRoom,
      ])
      expect((await tx.as(anon).query(LIMITS, [seed.livingRoom])).rows[0]).toMatchObject({
        accepts: true,
        max_amount: "50000000",
      })
    })
  })
})

describe("blessings wall (privacy applied)", () => {
  const WALL = "select * from public.get_public_blessings($1, $2, $3)"

  it("shows names, messages and amounts the couple made public, never emails", async () => {
    await transaction(async (tx) => {
      const { rows, fields } = await tx.as(anon).query(WALL, [seed.rahulWedding, null, 50])
      expect(fields.map((field) => field.name)).not.toContain("guest_email")
      expect(rows).toHaveLength(10)
      const vikram = rows.find((row) => row.message === "With love from all of us.")
      // Anonymous: neither the name nor the amount is shown to other guests.
      expect(vikram).toMatchObject({ display_name: null, amount: null })
      const rohan = rows.find((row) => row.display_name === "Rohan Gupta (Demo)")
      expect(rohan?.amount).toBe("500100") // net of the ₹5,000 refund
      expect(rows.map((row) => row.message)).not.toContain("Pending — must not count")
      expect(rows.map((row) => row.message)).not.toContain("Failed — must not count")
    })
  })

  it("filters by dream", async () => {
    await transaction(async (tx) => {
      const { rows } = await tx.as(anon).query(WALL, [seed.rahulWedding, seed.singapore, 50])
      expect(rows).toHaveLength(4)
      expect(new Set(rows.map((row) => row.item_title))).toEqual(new Set(["Singapore Honeymoon"]))
    })
  })

  it("hides names and amounts when the couple keeps them private", async () => {
    await transaction(async (tx) => {
      await tx.sql(
        "update public.weddings set show_contributor_names = false, show_contribution_amounts = false where id = $1",
        [seed.rahulWedding]
      )
      const { rows } = await tx.as(anon).query(WALL, [seed.rahulWedding, null, 50])
      expect(rows).toHaveLength(5) // only contributions with a message remain
      expect(rows.every((row) => row.display_name === null && row.amount === null)).toBe(true)

      await tx.sql("update public.weddings set show_guest_messages = false where id = $1", [
        seed.rahulWedding,
      ])
      expect((await tx.as(anon).query(WALL, [seed.rahulWedding, null, 50])).rows).toHaveLength(0)
    })
  })

  it("is empty for drafts, and the couple's preview matches the public wall", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(anon).query(WALL, [seed.aishaWedding, null, 50])).rows).toHaveLength(0)
      const preview = await tx
        .as(rahul)
        .query("select * from public.get_blessings_preview($1, $2, $3)", [
          seed.rahulWedding,
          null,
          50,
        ])
      const guests = await tx.as(anon).query(WALL, [seed.rahulWedding, null, 50])
      expect(preview.rows).toEqual(guests.rows)
      const foreign = await tx
        .as(aisha)
        .query("select * from public.get_blessings_preview($1, $2, $3)", [
          seed.rahulWedding,
          null,
          50,
        ])
      expect(foreign.rows).toHaveLength(0)
    })
  })
})

describe("sitemap entries", () => {
  it("lists only live weddings whose couples opted in", async () => {
    await transaction(async (tx) => {
      const sql = "select slug from public.get_indexable_weddings()"
      expect((await tx.as(anon).query(sql)).rows).toHaveLength(0)
      await tx.sql("update public.weddings set allow_search_indexing = true")
      expect((await tx.as(anon).query(sql)).rows.map((row) => row.slug)).toEqual([
        "rahul-priya-demo",
      ])
    })
  })
})

describe("create_pending_contribution", () => {
  it("creates a pending, test-flagged contribution with a normalised email", async () => {
    await transaction(async (tx) => {
      const created = await contribute(tx, dreamVacation, 501000, { token: "receipt-token" })
      expect(created.outcome).toBe("created")
      const { rows } = await tx.sql(
        "select status, guest_email, is_test, amount, access_token_hash, expires_at > now() as live from public.contributions where id = $1",
        [created.contribution_id]
      )
      expect(rows[0]).toMatchObject({
        status: "pending",
        guest_email: "guest@example.com",
        is_test: true,
        amount: "501000",
        access_token_hash: hash("receipt-token"),
        live: true,
      })
    })
  })

  it("is not callable by guests or signed-in users directly", async () => {
    await transaction(async (tx) => {
      const args = [
        randomUUID(),
        dreamVacation,
        501000,
        "X",
        "x@example.com",
        null,
        false,
        null,
        false,
      ]
      expect((await tx.as(anon).fails(CREATE, args)).code).toBe(PG.insufficientPrivilege)
      expect((await tx.as(rahul).fails(CREATE, args)).code).toBe(PG.insufficientPrivilege)
    })
  })

  it("enforces the wedding's minimum and maximum", async () => {
    await transaction(async (tx) => {
      expect(await contribute(tx, dreamVacation, 5000)).toMatchObject({
        outcome: "amount_too_low",
        min_amount: "10100",
      })
      await tx.sql("update public.wishlist_items set allow_overfunding = true where id = $1", [
        seed.firstHome,
      ])
      expect(await contribute(tx, seed.firstHome, 50000100)).toMatchObject({
        outcome: "amount_too_high",
        max_amount: "50000000",
      })
    })
  })

  it("prevents overfunding and reports what remains", async () => {
    await transaction(async (tx) => {
      expect(await contribute(tx, seed.firstHome, 42800100)).toMatchObject({
        outcome: "would_overfund",
        max_amount: "42800000",
      })
      expect((await contribute(tx, seed.livingRoom, 10100)).outcome).toBe("fully_funded")
    })
  })

  it("holds capacity for live checkouts and releases it when they expire", async () => {
    await transaction(async (tx) => {
      const first = await contribute(tx, dreamVacation, 9749900)
      expect(first.outcome).toBe("created")
      expect((await contribute(tx, dreamVacation, 10100)).outcome).toBe("fully_funded")

      await tx.sql(
        "update public.contributions set expires_at = now() - interval '1 minute' where id = $1",
        [first.contribution_id]
      )
      expect((await contribute(tx, dreamVacation, 10100)).outcome).toBe("created")
    })
  })

  it("honours the couple's anonymity setting and closed items", async () => {
    await transaction(async (tx) => {
      await tx.sql("update public.weddings set allow_anonymous = false where id = $1", [
        seed.rahulWedding,
      ])
      expect((await contribute(tx, dreamVacation, 10100, { anonymous: true })).outcome).toBe(
        "anonymous_not_allowed"
      )
      expect((await contribute(tx, seed.coffee, 10100)).outcome).toBe("closed")
    })
  })
})

describe("payment updates (idempotent, legal transitions only)", () => {
  const funding = async (tx: Tx) => {
    const { rows } = await tx
      .as(anon)
      .query("select raised_amount from public.get_public_wishlist($1) where id = $2", [
        seed.rahulWedding,
        dreamVacation,
      ])
    return Number(rows[0].raised_amount)
  }

  it("marks a captured payment paid once, however many times it is reported", async () => {
    await transaction(async (tx) => {
      const before = await funding(tx)
      const id = await checkout(tx, dreamVacation, 501000, "order_capture")

      const first = await pay(tx, "order_capture", "captured", 501000)
      expect(first).toMatchObject({
        outcome: "applied",
        newly_paid: true,
        contribution_status: "paid",
      })
      const again = await pay(tx, "order_capture", "captured", 501000, "evt_duplicate")
      expect(again).toMatchObject({ outcome: "duplicate", newly_paid: false })

      expect(await funding(tx)).toBe(before + 501000)
      const { rows } = await tx.sql(
        "select c.status, c.paid_at is not null as paid, p.status as payment, p.provider_payment_id from public.contributions c join public.payments p on p.contribution_id = c.id where c.id = $1",
        [id]
      )
      expect(rows[0]).toMatchObject({
        status: "paid",
        paid: true,
        payment: "captured",
        provider_payment_id: "pay_order_capture",
      })

      const history = await tx.sql(
        "select h.to_status, h.source, h.provider_event_id from public.payment_status_history h join public.payments p on p.id = h.payment_id where p.provider_order_id = 'order_capture' order by h.created_at, h.to_status desc",
        []
      )
      expect(history.rows.map((row) => [row.to_status, row.source])).toEqual([
        ["created", "system"],
        ["captured", "webhook"],
      ])
      expect(history.rows[1].provider_event_id).toBe("evt_order_capture_captured")
    })
  })

  it("never counts pending, authorized or failed payments", async () => {
    await transaction(async (tx) => {
      const before = await funding(tx)
      await checkout(tx, dreamVacation, 501000, "order_pending")
      await checkout(tx, dreamVacation, 501000, "order_authorized")
      await pay(tx, "order_authorized", "authorized", 501000)
      await checkout(tx, dreamVacation, 501000, "order_failed")
      expect(await pay(tx, "order_failed", "failed", 501000)).toMatchObject({
        outcome: "applied",
        contribution_status: "failed",
      })
      expect(await funding(tx)).toBe(before)
    })
  })

  it("accepts a successful retry after a failed attempt, but never downgrades a capture", async () => {
    await transaction(async (tx) => {
      await checkout(tx, dreamVacation, 501000, "order_retry")
      await pay(tx, "order_retry", "failed", 501000)
      expect(await pay(tx, "order_retry", "captured", 501000)).toMatchObject({
        outcome: "applied",
        newly_paid: true,
        contribution_status: "paid",
      })
      expect(await pay(tx, "order_retry", "failed", null, "evt_late_failure")).toMatchObject({
        outcome: "stale",
        contribution_status: "paid",
      })
    })
  })

  it("refuses mismatched amounts and unknown orders without changing anything", async () => {
    await transaction(async (tx) => {
      await checkout(tx, dreamVacation, 501000, "order_mismatch")
      expect((await pay(tx, "order_mismatch", "captured", 999)).outcome).toBe("amount_mismatch")
      const { rows } = await tx.sql(
        "select status from public.payments where provider_order_id = 'order_mismatch'"
      )
      expect(rows[0].status).toBe("created")
      expect((await pay(tx, "order_missing", "captured", 501000)).outcome).toBe("unknown_order")
    })
  })

  it("records a late capture that overfunds a dream, flagged for review", async () => {
    await transaction(async (tx) => {
      const early = await checkout(tx, dreamVacation, 9749900, "order_early")
      await tx.sql(
        "update public.contributions set expires_at = now() - interval '1 minute', status = 'expired' where id = $1",
        [early]
      )
      await checkout(tx, dreamVacation, 9749900, "order_second")
      expect((await pay(tx, "order_second", "captured", 9749900)).flagged_reason).toBeNull()

      const late = await pay(tx, "order_early", "captured", 9749900)
      expect(late).toMatchObject({
        outcome: "applied",
        newly_paid: true,
        flagged_reason: "overfunded",
      })
    })
  })

  it("only links orders to pending contributions, idempotently", async () => {
    await transaction(async (tx) => {
      const id = await checkout(tx, dreamVacation, 501000, "order_link")
      const again = await tx.as(service).query(ATTACH, [id, "razorpay", "order_link", true])
      const { rows } = await tx.sql(
        "select id from public.payments where provider_order_id = 'order_link'"
      )
      expect(again.rows[0].payment_id).toBe(rows[0].id)

      await pay(tx, "order_link", "captured", 501000)
      const error = await tx.as(service).fails(ATTACH, [id, "razorpay", "order_other", true])
      expect(error.code).toBe("22023")
    })
  })
})

describe("refund ledger", () => {
  async function paidContribution(tx: Tx, orderId: string) {
    const id = await checkout(tx, dreamVacation, 501000, orderId)
    await pay(tx, orderId, "captured", 501000)
    return id
  }

  const refund = (
    tx: Tx,
    orderId: string,
    refundId: string | null,
    amount: number,
    status: string
  ) =>
    tx
      .as(service)
      .query(REFUND, [
        "razorpay",
        `pay_${orderId}`,
        refundId,
        amount,
        status,
        "Guest request",
        seed.admin,
        "admin",
        null,
      ])
      .then((result) => result.rows[0])

  it("deducts only processed refunds and never edits the original amounts", async () => {
    await transaction(async (tx) => {
      const id = await paidContribution(tx, "order_refund")

      expect(await refund(tx, "order_refund", "rfnd_1", 100000, "pending")).toMatchObject({
        outcome: "applied",
        refunded_total: "0",
        contribution_status: "paid",
      })
      expect(await refund(tx, "order_refund", "rfnd_1", 100000, "processed")).toMatchObject({
        outcome: "applied",
        refunded_total: "100000",
        contribution_status: "partially_refunded",
      })
      expect((await refund(tx, "order_refund", "rfnd_1", 100000, "processed")).outcome).toBe(
        "duplicate"
      )
      expect(await refund(tx, "order_refund", "rfnd_2", 401000, "processed")).toMatchObject({
        refunded_total: "501000",
        contribution_status: "refunded",
      })
      expect((await refund(tx, "order_refund", "rfnd_3", 100, "pending")).outcome).toBe(
        "exceeds_payment"
      )

      const { rows } = await tx.sql(
        "select c.amount, c.refunded_amount, p.amount as paid, p.status from public.contributions c join public.payments p on p.contribution_id = c.id where c.id = $1",
        [id]
      )
      expect(rows[0]).toMatchObject({
        amount: "501000",
        refunded_amount: "501000",
        paid: "501000",
        status: "refunded",
      })
    })
  })

  it("refuses refunds for payments that were never captured", async () => {
    await transaction(async (tx) => {
      await checkout(tx, dreamVacation, 501000, "order_unpaid")
      await pay(tx, "order_unpaid", "authorized", 501000)
      expect((await refund(tx, "order_unpaid", "rfnd_x", 1000, "pending")).outcome).toBe(
        "not_refundable"
      )
      expect((await refund(tx, "order_nobody", "rfnd_y", 1000, "pending")).outcome).toBe(
        "unknown_payment"
      )
    })
  })
})

describe("webhook events", () => {
  const RECORD = "select * from public.record_payment_event($1, $2, $3, $4)"

  it("stores each provider event once and reports duplicates", async () => {
    await transaction(async (tx) => {
      const payload = JSON.stringify({ event: "payment.captured" })
      const first = await tx
        .as(service)
        .query(RECORD, ["razorpay", "evt_1", "payment.captured", payload])
      expect(first.rows[0]).toMatchObject({ is_new: true, status: "received" })

      await tx
        .as(service)
        .query("select public.finish_payment_event($1, 'processed', null)", [first.rows[0].id])
      const again = await tx
        .as(service)
        .query(RECORD, ["razorpay", "evt_1", "payment.captured", payload])
      expect(again.rows[0]).toMatchObject({
        id: first.rows[0].id,
        is_new: false,
        status: "processed",
      })
      expect(
        (
          await tx.sql(
            "select count(*)::int as n from public.payment_events where provider_event_id = 'evt_1'"
          )
        ).rows[0].n
      ).toBe(1)
    })
  })

  it("keeps raw payloads away from couples and guests", async () => {
    await transaction(async (tx) => {
      expect((await tx.as(rahul).query("select 1 from public.payment_events")).rows).toHaveLength(0)
      expect((await tx.as(anon).fails("select 1 from public.payment_events")).code).toBe(
        PG.insufficientPrivilege
      )
    })
  })
})

describe("receipts and status", () => {
  it("shows a receipt only to the holder of the secret token", async () => {
    await transaction(async (tx) => {
      const created = await contribute(tx, dreamVacation, 501000, { token: "secret-receipt" })
      const sql = "select * from public.get_contribution_receipt($1, $2)"
      const wrong = await tx.as(service).query(sql, [created.contribution_id, hash("guess")])
      expect(wrong.rows).toHaveLength(0)
      const right = await tx
        .as(service)
        .query(sql, [created.contribution_id, hash("secret-receipt")])
      expect(right.rows[0]).toMatchObject({
        status: "pending",
        item_title: "Dream Vacation",
        wedding_slug: "rahul-priya-demo",
        partner_one_name: "Rahul",
      })
    })
  })

  it("reports status without personal data", async () => {
    await transaction(async (tx) => {
      const { rows, fields } = await tx
        .as(service)
        .query("select * from public.get_contribution_status($1)", [seed.paidContribution])
      expect(rows[0]).toEqual({ status: "paid", is_test: true })
      expect(fields.map((field) => field.name)).toEqual(["status", "is_test"])
    })
  })

  it("hides receipt-token hashes from couples", async () => {
    await transaction(async (tx) => {
      const error = await tx.as(rahul).fails("select access_token_hash from public.contributions")
      expect(error.code).toBe(PG.insufficientPrivilege)
      expect(
        (
          await tx
            .as(rahul)
            .query("select id, guest_email, flagged_reason from public.contributions")
        ).rows
      ).toHaveLength(12)
    })
  })

  it("finds stuck provider checkouts for reconciliation, never simulated ones", async () => {
    await transaction(async (tx) => {
      await checkout(tx, dreamVacation, 501000, "order_stuck")
      await tx.sql(
        "update public.payments set created_at = now() - interval '20 minutes' where provider_order_id in ('order_stuck', 'test_order_demo_004')"
      )
      const { rows } = await tx
        .as(service)
        .query("select provider_order_id from public.get_payments_to_reconcile(600, 50)")
      expect(rows.map((row) => row.provider_order_id)).toEqual(["order_stuck"])
    })
  })
})

describe("guest convenience fee", () => {
  const CREATE_WITH_FEE = `select * from public.create_pending_contribution($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`

  async function checkoutWithFee(tx: Tx, amount: number, fee: number, orderId: string) {
    const { rows } = await tx
      .as(service)
      .query<Created>(CREATE_WITH_FEE, [
        randomUUID(),
        dreamVacation,
        amount,
        "Fee Guest",
        "fee@example.com",
        null,
        false,
        hash(orderId),
        true,
        fee,
      ])
    expect(rows[0].outcome).toBe("created")
    const id = rows[0].contribution_id as string
    await tx.as(service).query(ATTACH, [id, "razorpay", orderId, true])
    return id
  }

  const refund = (tx: Tx, orderId: string, refundId: string, amount: number) =>
    tx
      .as(service)
      .query(REFUND, [
        "razorpay",
        `pay_${orderId}`,
        refundId,
        amount,
        "processed",
        "Guest request",
        seed.admin,
        "admin",
        null,
      ])
      .then((result) => result.rows[0])

  const amounts = (tx: Tx, id: string) =>
    tx
      .sql(
        `select c.amount, c.fee_amount, c.refunded_amount, c.status as contribution_status,
                p.amount as charged, p.status as payment_status
           from public.contributions c join public.payments p on p.contribution_id = c.id
          where c.id = $1`,
        [id]
      )
      .then((result) => result.rows[0])

  it("charges gift + fee, accepts only that amount, and counts only the gift", async () => {
    await transaction(async (tx) => {
      const id = await checkoutWithFee(tx, 501000, 12600, "order_fee")
      expect(await amounts(tx, id)).toMatchObject({
        amount: "501000",
        fee_amount: "12600",
        charged: "513600",
      })
      // The provider must report the full charge; the gift alone is a mismatch.
      expect((await pay(tx, "order_fee", "captured", 501000)).outcome).toBe("amount_mismatch")
      expect(await pay(tx, "order_fee", "captured", 513600)).toMatchObject({
        outcome: "applied",
        contribution_status: "paid",
      })
      // Dream Vacation: ₹1,00,000 target, ₹2,501 verified in the seed + this ₹5,010 gift (not the fee).
      const { rows } = await tx.as(anon).query(LIMITS, [dreamVacation])
      expect(rows[0].max_amount).toBe(String(10_000_000 - 250_100 - 501_000))
    })
  })

  it("refunds the gift first, then the fee, never more than was charged", async () => {
    await transaction(async (tx) => {
      const id = await checkoutWithFee(tx, 501000, 12600, "order_fee_refund")
      await pay(tx, "order_fee_refund", "captured", 513600)

      await refund(tx, "order_fee_refund", "rfnd_f1", 100000)
      expect(await amounts(tx, id)).toMatchObject({
        refunded_amount: "100000",
        contribution_status: "partially_refunded",
        payment_status: "partially_refunded",
      })
      await refund(tx, "order_fee_refund", "rfnd_f2", 401000)
      expect(await amounts(tx, id)).toMatchObject({
        refunded_amount: "501000",
        contribution_status: "refunded",
        payment_status: "partially_refunded",
      })
      expect(await refund(tx, "order_fee_refund", "rfnd_f3", 12600)).toMatchObject({
        outcome: "applied",
        refunded_total: "513600",
      })
      expect(await amounts(tx, id)).toMatchObject({
        refunded_amount: "501000",
        contribution_status: "refunded",
        payment_status: "refunded",
      })
      expect((await refund(tx, "order_fee_refund", "rfnd_f4", 1)).outcome).toBe("exceeds_payment")
    })
  })

  it("rejects invalid fees and never lets a fee change afterwards", async () => {
    await transaction(async (tx) => {
      const args = (fee: number | null) => [
        randomUUID(),
        dreamVacation,
        501000,
        "Fee Guest",
        "fee@example.com",
        null,
        false,
        null,
        true,
        fee,
      ]
      expect((await tx.as(service).fails(CREATE_WITH_FEE, args(-1))).code).toBe(
        PG.invalidParameterValue
      )
      expect((await tx.as(service).fails(CREATE_WITH_FEE, args(501001))).code).toBe(
        PG.invalidParameterValue
      )
      expect((await tx.as(service).fails(CREATE_WITH_FEE, args(null))).code).toBe(
        PG.invalidParameterValue
      )

      const id = await checkoutWithFee(tx, 501000, 12600, "order_fee_fixed")
      expect(
        (
          await tx
            .as(service)
            .fails("update public.contributions set fee_amount = 0 where id = $1", [id])
        ).code
      ).toBe(PG.insufficientPrivilege)
    })
  })

  it("shows the fee on the guest's receipt but not to the couple", async () => {
    await transaction(async (tx) => {
      const id = await checkoutWithFee(tx, 501000, 12600, "order_fee_receipt")
      const receipt = await tx
        .as(service)
        .query("select * from public.get_contribution_receipt($1, $2)", [
          id,
          hash("order_fee_receipt"),
        ])
      expect(receipt.rows[0]).toMatchObject({ amount: "501000", fee_amount: "12600" })
      expect(
        (
          await tx
            .as(rahul)
            .fails("select fee_amount from public.contributions where id = $1", [id])
        ).code
      ).toBe(PG.insufficientPrivilege)
    })
  })
})
