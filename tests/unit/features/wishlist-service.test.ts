// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Wedding } from "@/features/weddings/types"
import type { Db } from "@/features/weddings/service"
import type { ItemValues } from "@/features/wishlist/schemas"
import {
  checkAgainstWedding,
  createItem,
  removeItem,
  reorderItems,
  toItemColumns,
  updateItem,
} from "@/features/wishlist/service"

import {
  createFakeDb,
  FILE_ID,
  OTHER_WEDDING_ID,
  USER_ID,
  WEDDING_ID,
} from "../helpers/fake-supabase"

const ITEM_ID = "c0000000-0000-4000-8000-000000000001"

const wedding = {
  id: WEDDING_ID,
  minContribution: 10_100,
  maxContribution: 50_000_000,
} as Wedding
const ctx = { wedding, role: "owner" as const }

const cash: ItemValues = {
  itemType: "cash",
  title: "Singapore Honeymoon",
  description: null,
  categoryId: null,
  imageUrl: null,
  isPublic: true,
  suggestedAmounts: [10_100, 50_100],
  targetAmount: 15_000_000,
  allowContributions: true,
  allowOverfunding: false,
}

const gift: ItemValues = {
  itemType: "physical",
  title: "Coffee Machine",
  description: null,
  categoryId: null,
  imageUrl: null,
  isPublic: true,
  suggestedAmounts: [10_100],
  productPrice: 1_899_900,
  externalUrl: "https://shop.example.com/coffee",
  allowReservation: true,
  allowContributions: false,
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined)
})

describe("toItemColumns", () => {
  it("clears gift-only fields on cash dreams (the database requires it)", () => {
    expect(toItemColumns(cash)).toMatchObject({
      item_type: "cash",
      target_amount: 15_000_000,
      product_price: null,
      external_url: null,
      allow_reservation: false,
    })
  })

  it("clears dream-only fields on gifts and drops suggestions when cash is off", () => {
    expect(toItemColumns(gift)).toMatchObject({
      item_type: "physical",
      target_amount: null,
      product_price: 1_899_900,
      allow_overfunding: false,
      suggested_amounts: [],
    })
    expect(toItemColumns({ ...gift, allowContributions: true }).suggested_amounts).toEqual([10_100])
  })
})

describe("checkAgainstWedding", () => {
  it("keeps suggested amounts within the couple's contribution limits", () => {
    const tight = { ...wedding, minContribution: 50_100 }
    expect(checkAgainstWedding(cash, tight)).toMatchObject({
      ok: false,
      error: { fields: { suggestedAmounts: [expect.stringContaining("₹501")] } },
    })
  })

  it("refuses a target smaller than the minimum contribution", () => {
    const tight = { ...wedding, minContribution: 50_100 }
    const result = checkAgainstWedding(
      { ...cash, suggestedAmounts: [], targetAmount: 20_000 },
      tight
    )
    expect(result).toMatchObject({
      ok: false,
      error: { fields: { targetAmount: expect.any(Array) } },
    })
  })
})

describe("createItem", () => {
  it("appends the item after the current last one, as active", async () => {
    const fake = createFakeDb({
      from: (query) =>
        query.op === "select"
          ? { data: { sort_order: 40 } }
          : query.op === "insert"
            ? { data: { id: ITEM_ID } }
            : undefined,
    })
    const result = await createItem(fake.db as unknown as Db, ctx, USER_ID, cash)
    expect(result).toEqual({ ok: true, data: { itemId: ITEM_ID } })
    expect(fake.queries[1].payload).toMatchObject({
      wedding_id: WEDDING_ID,
      sort_order: 50,
      status: "active",
      item_type: "cash",
    })
  })

  it.each([
    `users/${USER_ID}/${FILE_ID}.webp`,
    `weddings/${OTHER_WEDDING_ID}/${FILE_ID}.webp`,
    "https://images.example.com/x.jpg",
  ])("only accepts photos from the wedding's own folder (%s)", async (imageUrl) => {
    const fake = createFakeDb()
    const result = await createItem(fake.db as unknown as Db, ctx, USER_ID, { ...cash, imageUrl })
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(fake.queries).toHaveLength(0)
  })
})

describe("updateItem", () => {
  const existing = (row: Record<string, unknown>) =>
    createFakeDb({
      from: (query) =>
        query.op === "select"
          ? { data: row }
          : query.op === "update"
            ? { data: { id: ITEM_ID } }
            : undefined,
    })

  it("never changes an item's type", async () => {
    const fake = existing({ id: ITEM_ID, item_type: "physical", image_url: null })
    const result = await updateItem(fake.db as unknown as Db, ctx, USER_ID, ITEM_ID, cash)
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(fake.queries.some((query) => query.op === "update")).toBe(false)
  })

  it("treats items of other weddings as not found", async () => {
    const fake = createFakeDb({ from: () => ({ data: null }) })
    expect(await updateItem(fake.db as unknown as Db, ctx, USER_ID, ITEM_ID, cash)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    })
    expect(fake.queries[0].filters).toContainEqual(["eq", "wedding_id", WEDDING_ID])
  })

  it("updates without touching the type and cleans up a replaced photo", async () => {
    const oldPhoto = `weddings/${WEDDING_ID}/${FILE_ID}.webp`
    const fake = existing({ id: ITEM_ID, item_type: "cash", image_url: oldPhoto })
    const result = await updateItem(fake.db as unknown as Db, ctx, USER_ID, ITEM_ID, cash)
    expect(result.ok).toBe(true)
    const update = fake.queries.find((query) => query.op === "update")
    expect(update?.payload).not.toHaveProperty("item_type")
    expect(update?.filters).toEqual([
      ["eq", "id", ITEM_ID],
      ["eq", "wedding_id", WEDDING_ID],
    ])
    expect(fake.bucket.remove).toHaveBeenCalledWith([oldPhoto])
  })
})

describe("removeItem", () => {
  it("archives instead of deleting when money or reservations are attached", async () => {
    const fake = createFakeDb({
      from: (query) => {
        if (query.op === "select")
          return { data: { id: ITEM_ID, item_type: "cash", image_url: null } }
        if (query.op === "delete") return { error: { code: "23503" } }
        return { data: { id: ITEM_ID } }
      },
    })
    const result = await removeItem(fake.db as unknown as Db, ctx, USER_ID, ITEM_ID)
    expect(result).toEqual({ ok: true, data: { outcome: "archived" } })
    expect(fake.queries.at(-1)).toMatchObject({ op: "update", payload: { status: "archived" } })
  })

  it("deletes an item without history and removes its photo", async () => {
    const photo = `weddings/${WEDDING_ID}/${FILE_ID}.webp`
    const fake = createFakeDb({
      from: (query) =>
        query.op === "select"
          ? { data: { id: ITEM_ID, item_type: "cash", image_url: photo } }
          : { data: { id: ITEM_ID } },
    })
    expect(await removeItem(fake.db as unknown as Db, ctx, USER_ID, ITEM_ID)).toEqual({
      ok: true,
      data: { outcome: "deleted" },
    })
    expect(fake.bucket.remove).toHaveBeenCalledWith([photo])
  })
})

describe("reorderItems", () => {
  it("reports a stale list as a conflict", async () => {
    const fake = createFakeDb({ rpc: () => ({ error: { code: "P0002" } }) })
    expect(await reorderItems(fake.db as unknown as Db, ctx, [ITEM_ID])).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    })
    expect(fake.rpcCalls[0]).toEqual({
      name: "reorder_wishlist_items",
      args: { p_wedding_id: WEDDING_ID, p_item_ids: [ITEM_ID] },
    })
  })
})
