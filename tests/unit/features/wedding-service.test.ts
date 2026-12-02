// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

import { mapWedding, type WeddingRow } from "@/features/weddings/mappers"
import {
  changeSlug,
  checkSlug,
  createWedding,
  publishWedding,
  saveCustomisation,
  unpublishWedding,
  type Db,
} from "@/features/weddings/service"
import type { MemberRole, WeddingContext } from "@/features/weddings/types"

import {
  createFakeDb,
  FILE_ID,
  OTHER_USER_ID,
  USER_ID,
  WEDDING_ID,
  type RecordedQuery,
} from "../helpers/fake-supabase"

const actor = { id: USER_ID, emailConfirmed: true }
const couple = { partnerOneName: "Rahul", partnerTwoName: "Priya", profileImage: null }

function context(role: MemberRole = "owner", overrides: Partial<WeddingRow> = {}): WeddingContext {
  return {
    role,
    wedding: mapWedding({
      id: WEDDING_ID,
      owner_id: USER_ID,
      slug: "rahul-priya",
      title: null,
      partner_one_name: "Rahul",
      partner_two_name: "Priya",
      cover_image: null,
      profile_image: null,
      story: null,
      welcome_message: null,
      wedding_date: null,
      venue: null,
      city: null,
      currency: "INR",
      status: "draft",
      is_public: false,
      onboarding_step: 7,
      show_date: true,
      show_venue: true,
      show_city: true,
      show_contributor_names: true,
      show_contribution_amounts: false,
      show_guest_messages: false,
      allow_anonymous: true,
      allow_search_indexing: false,
      min_contribution: 10100,
      max_contribution: 50000000,
      published_at: null,
      suspended_at: null,
      suspension_reason: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
      ...overrides,
    }),
  }
}

const updated = (query: RecordedQuery) =>
  query.op === "update" ? { data: { id: WEDDING_ID } } : undefined

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  vi.spyOn(console, "warn").mockImplementation(() => undefined)
})

describe("createWedding", () => {
  it("creates a draft with the first available address and unlocks step 3", async () => {
    const fake = createFakeDb({
      rpc: () => ({ data: "rahul-priya" }),
      from: (query) => (query.op === "insert" ? { data: { id: WEDDING_ID } } : undefined),
    })
    const result = await createWedding(fake.db as unknown as Db, actor, couple)

    expect(result).toEqual({ ok: true, data: { weddingId: WEDDING_ID } })
    expect(fake.rpcCalls[0]).toMatchObject({ name: "first_available_slug" })
    expect((fake.rpcCalls[0].args as { p_candidates: string[] }).p_candidates[0]).toBe(
      "rahul-priya"
    )
    expect(fake.queries[0]).toMatchObject({
      table: "weddings",
      op: "insert",
      payload: {
        owner_id: USER_ID,
        partner_one_name: "Rahul",
        partner_two_name: "Priya",
        slug: "rahul-priya",
        onboarding_step: 3,
      },
    })
  })

  it("retries with a random suffix when another couple takes the address first", async () => {
    let attempts = 0
    const fake = createFakeDb({
      rpc: () => ({ data: "rahul-priya" }),
      from: () => (++attempts === 1 ? { error: { code: "23505" } } : { data: { id: WEDDING_ID } }),
    })
    const result = await createWedding(fake.db as unknown as Db, actor, couple, {
      random: () => 0.5,
    })

    expect(result.ok).toBe(true)
    const slugs = fake.queries.map((query) => (query.payload as { slug: string }).slug)
    expect(slugs[0]).toBe("rahul-priya")
    expect(slugs[1]).toMatch(/^rahul-priya-[a-z2-9]{6}$/)
  })

  it("never attaches a photo from someone else's folder", async () => {
    const fake = createFakeDb()
    const result = await createWedding(fake.db as unknown as Db, actor, {
      ...couple,
      profileImage: `users/${OTHER_USER_ID}/${FILE_ID}.webp`,
    })
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(fake.queries).toHaveLength(0)
    expect(fake.rpcCalls).toHaveLength(0)
  })

  it("accepts a couple photo uploaded to the user's own folder before the wedding exists", async () => {
    const fake = createFakeDb({
      rpc: () => ({ data: "rahul-priya" }),
      from: () => ({ data: { id: WEDDING_ID } }),
    })
    const profileImage = `users/${USER_ID}/${FILE_ID}.webp`
    expect(
      (await createWedding(fake.db as unknown as Db, actor, { ...couple, profileImage })).ok
    ).toBe(true)
    expect(fake.queries[0].payload).toMatchObject({ profile_image: profileImage })
  })
})

describe("publishing", () => {
  const withItems = (count: number) =>
    createFakeDb({
      from: (query) =>
        query.op === "select"
          ? { count }
          : query.op === "update"
            ? { data: { id: WEDDING_ID } }
            : undefined,
    })

  it("publishes when the couple has at least one visible, active item", async () => {
    const fake = withItems(2)
    expect(await publishWedding(fake.db as unknown as Db, actor, context())).toEqual({
      ok: true,
      data: undefined,
    })
    expect(fake.queries[0].filters).toEqual([
      ["eq", "wedding_id", WEDDING_ID],
      ["eq", "status", "active"],
      ["eq", "is_public", true],
    ])
    expect(fake.queries[1].payload).toEqual({
      status: "published",
      is_public: true,
      onboarding_step: 7,
    })
  })

  it("refuses an empty page", async () => {
    const fake = withItems(0)
    const result = await publishWedding(fake.db as unknown as Db, actor, context())
    expect(result).toMatchObject({ ok: false, error: { code: "CONFLICT" } })
    expect(fake.queries.some((query) => query.op === "update")).toBe(false)
  })

  it.each([
    ["an editor", context("editor"), actor],
    ["an unconfirmed email", context(), { ...actor, emailConfirmed: false }],
    ["a suspended page", context("owner", { suspended_at: "2026-12-01T00:00:00Z" }), actor],
  ])("refuses %s without touching the database", async (_, ctx, who) => {
    const fake = withItems(3)
    const result = await publishWedding(fake.db as unknown as Db, who, ctx)
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
    expect(fake.queries).toHaveLength(0)
  })

  it("unpublishes by returning the page to draft", async () => {
    const fake = createFakeDb({ from: updated })
    expect((await unpublishWedding(fake.db as unknown as Db, context("partner"))).ok).toBe(true)
    expect(fake.queries[0].payload).toEqual({ status: "draft", is_public: false })
  })

  it("reports a wedding the caller can no longer change as not found", async () => {
    const fake = createFakeDb({ from: () => ({ data: null }) })
    expect(await unpublishWedding(fake.db as unknown as Db, context())).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    })
  })
})

describe("page address", () => {
  it("classifies addresses without leaking anything else", async () => {
    const fake = createFakeDb({
      rpc: (_, args) => ({ data: (args as { p_slug: string }).p_slug === "free-one" }),
    })
    const db = fake.db as unknown as Db
    expect(await checkSlug(db, context(), "rahul-priya")).toEqual({
      ok: true,
      data: { status: "current" },
    })
    expect(await checkSlug(db, context(), "admin")).toEqual({
      ok: true,
      data: { status: "invalid" },
    })
    expect(await checkSlug(db, context(), "free-one")).toEqual({
      ok: true,
      data: { status: "available" },
    })
    expect(await checkSlug(db, context(), "taken-one")).toEqual({
      ok: true,
      data: { status: "taken" },
    })
    expect(fake.rpcCalls).toHaveLength(2)
  })

  it("lets only the couple change it, and explains a race for the same address", async () => {
    const forbidden = await changeSlug(
      createFakeDb().db as unknown as Db,
      context("editor"),
      "new-slug"
    )
    expect(forbidden).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })

    const fake = createFakeDb({ from: () => ({ error: { code: "23505" } }) })
    expect(await changeSlug(fake.db as unknown as Db, context(), "new-slug")).toMatchObject({
      ok: false,
      error: { code: "CONFLICT", fields: { slug: ["That address is taken"] } },
    })
  })
})

describe("replacing photos", () => {
  it("removes the old cover from storage once the new one is saved", async () => {
    const oldCover = `weddings/${WEDDING_ID}/${FILE_ID}.webp`
    const newCover = `weddings/${WEDDING_ID}/c0ffee00-0000-4000-8000-000000000002.webp`
    const fake = createFakeDb({ from: updated })
    const result = await saveCustomisation(
      fake.db as unknown as Db,
      actor,
      context("owner", { cover_image: oldCover }),
      { title: null, welcomeMessage: null, coverImage: newCover }
    )
    expect(result.ok).toBe(true)
    expect(fake.bucket.remove).toHaveBeenCalledWith([oldCover])
  })

  it("never deletes bundled site images", async () => {
    const fake = createFakeDb({ from: updated })
    await saveCustomisation(
      fake.db as unknown as Db,
      actor,
      context("owner", { cover_image: "/images/marketing/hero-henna-hands.jpg" }),
      { title: null, welcomeMessage: null, coverImage: null }
    )
    expect(fake.bucket.remove).not.toHaveBeenCalled()
  })

  it("rejects a cover photo from another wedding", async () => {
    const fake = createFakeDb({ from: updated })
    const result = await saveCustomisation(fake.db as unknown as Db, actor, context(), {
      title: null,
      welcomeMessage: null,
      coverImage: `weddings/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/${FILE_ID}.webp`,
    })
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(fake.queries).toHaveLength(0)
  })
})
