// @vitest-environment node
import { createHash } from "node:crypto"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeDb, WEDDING_ID } from "../helpers/fake-supabase"
import { deriveGuestToken } from "@/lib/security/tokens"

let fake = createFakeDb()
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => fake.db }))
vi.mock("@/lib/supabase/config", () => ({ isSupabaseConfigured: () => true }))
vi.mock("@/config/env", () => ({
  getServerEnv: () => ({ SUPABASE_SECRET_KEY: "sk", NEXT_PUBLIC_POSTHOG_KEY: undefined }),
}))

const withinLimit = vi.fn(async () => true)
vi.mock("@/lib/security/rate-limit", () => ({
  GUEST_LIMITS: {
    reserveGift: { limit: 6, windowSeconds: 600 },
    reservationAction: { limit: 30, windowSeconds: 600 },
  },
  isWithinRateLimit: (...args: unknown[]) => withinLimit(...(args as [])),
}))

const getPublicItemSlug = vi.fn(async (): Promise<string | null> => "rahul-priya")
vi.mock("@/features/weddings/public-queries", () => ({
  getPublicItemSlug: () => getPublicItemSlug(),
}))

const updateTag = vi.fn()
const revalidateTag = vi.fn()
vi.mock("next/cache", () => ({ updateTag, revalidateTag }))

const notifyGiftReserved = vi.fn(async () => undefined)
const notifyGiftPurchased = vi.fn(async () => undefined)
vi.mock("@/features/notifications/service", () => ({ notifyGiftReserved, notifyGiftPurchased }))

const { reserveGift, actOnGuestReservation, getGuestReservation } =
  await import("@/features/reservations/service")

const ITEM = "c0000000-0000-4000-8000-000000000003"
const guest = { itemId: ITEM, guestName: "Farah", guestEmail: "farah@example.com" }
const ctx = { ip: "203.0.113.7", context: "action" as const }

beforeEach(() => {
  vi.clearAllMocks()
  withinLimit.mockResolvedValue(true)
  getPublicItemSlug.mockResolvedValue("rahul-priya")
  fake = createFakeDb()
})

describe("reserveGift", () => {
  it("reserves with a derived secret link and stores only its hash", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "created",
          reservation_id: "r",
          wedding_id: WEDDING_ID,
          expires_at: "2027-01-01T00:00:00Z",
        },
      }),
    })
    const result = await reserveGift(guest, ctx)
    if (!result.ok) throw new Error(result.error.message)
    const args = fake.rpcCalls[0].args as {
      p_reservation_id: string
      p_token_hash: string
      p_hold_days: number
    }
    const token = deriveGuestToken("reservation", args.p_reservation_id)
    expect(result.data).toEqual({
      token,
      path: `/reservation/${token}`,
      expiresAt: "2027-01-01T00:00:00Z",
    })
    expect(args.p_token_hash).toBe(createHash("sha256").update(token).digest("hex"))
    expect(args.p_hold_days).toBe(7)
    expect(updateTag).toHaveBeenCalledWith(`wedding:${WEDDING_ID}`)
    await vi.waitFor(() => expect(notifyGiftReserved).toHaveBeenCalledWith(args.p_reservation_id))
  })

  it.each([
    ["already_reserved", "CONFLICT", /just reserved/],
    ["already_purchased", "CONFLICT", /already been bought/],
    ["not_reservable", "CONFLICT", /can't be reserved/],
    ["item_unavailable", "NOT_FOUND", /no longer on the wishlist/],
  ])("explains %s", async (outcome, code, message) => {
    fake = createFakeDb({
      rpc: () => ({
        data: { outcome, reservation_id: null, wedding_id: WEDDING_ID, expires_at: null },
      }),
    })
    const result = await reserveGift(guest, ctx)
    expect(result).toMatchObject({ ok: false, error: { code } })
    if (!result.ok) expect(result.error.message).toMatch(message)
    expect(notifyGiftReserved).not.toHaveBeenCalled()
  })

  it("rejects bots, rate-limited callers and hidden items before reserving", async () => {
    expect((await reserveGift({ ...guest, website: "x" }, ctx)).ok).toBe(false)
    withinLimit.mockResolvedValueOnce(false)
    expect(await reserveGift(guest, ctx)).toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED" },
    })
    getPublicItemSlug.mockResolvedValueOnce(null)
    expect(await reserveGift(guest, ctx)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
    expect(fake.rpcCalls).toHaveLength(0)
  })
})

describe("guest actions with the secret link", () => {
  const token = deriveGuestToken("reservation", "6f1c2d3e-0000-4000-8000-000000000001")

  it("tells the couple once when a gift is marked bought", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "applied",
          reservation_id: "r1",
          wedding_id: WEDDING_ID,
          status: "purchased",
          newly_purchased: true,
        },
      }),
    })
    expect(await actOnGuestReservation(token, "confirm_purchase", ctx)).toEqual({
      ok: true,
      data: { status: "purchased" },
    })
    expect((fake.rpcCalls[0].args as { p_token_hash: string }).p_token_hash).toBe(
      createHash("sha256").update(token).digest("hex")
    )
    await vi.waitFor(() => expect(notifyGiftPurchased).toHaveBeenCalledWith("r1"))
  })

  it("explains when someone else took the gift after the hold lapsed", async () => {
    fake = createFakeDb({
      rpc: () => ({
        data: {
          outcome: "taken",
          reservation_id: "r1",
          wedding_id: WEDDING_ID,
          status: "expired",
          newly_purchased: false,
        },
      }),
    })
    const result = await actOnGuestReservation(token, "confirm_purchase", ctx)
    expect(result).toMatchObject({ ok: false, error: { code: "CONFLICT" } })
  })

  it("ignores malformed tokens and unknown actions", async () => {
    expect(await actOnGuestReservation("short", "cancel", ctx)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    })
    expect(await actOnGuestReservation(token, "delete", ctx)).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    })
    expect(await getGuestReservation("../etc/passwd")).toBeNull()
    expect(fake.rpcCalls).toHaveLength(0)
  })
})
