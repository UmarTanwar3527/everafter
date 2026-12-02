// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeDb, USER_ID, WEDDING_ID } from "../helpers/fake-supabase"

const refresh = vi.fn()
const updateTag = vi.fn()
const revalidateTag = vi.fn()
vi.mock("next/cache", () => ({ refresh, updateTag, revalidateTag }))

const notifyWeddingPublished = vi.fn(async () => undefined)
vi.mock("@/features/notifications/service", () => ({ notifyWeddingPublished }))

const authoriseUser = vi.fn()
const authoriseWedding = vi.fn()
vi.mock("@/features/weddings/access", () => ({ authoriseUser, authoriseWedding }))

const getWeddingContextForUser = vi.fn()
vi.mock("@/features/weddings/queries", () => ({ getWeddingContextForUser }))

let fake = createFakeDb()
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => fake.db }))

const { publishWeddingAction, saveCoupleAction, saveDetailsAction, continueOnboardingAction } =
  await import("@/features/weddings/actions")
const { removeWishlistItemAction, reorderWishlistAction, saveWishlistItemAction } =
  await import("@/features/wishlist/actions")

const user = {
  id: USER_ID,
  email: "rahul@example.com",
  emailConfirmed: true,
  fullName: "Rahul",
  status: "active",
}
const session = (role: "owner" | "editor" = "owner") => ({
  ok: true,
  data: {
    user,
    role,
    wedding: {
      id: WEDDING_ID,
      slug: "rahul-priya",
      onboardingStep: 5,
      suspendedAt: null,
      profileImage: null,
      minContribution: 10_100,
      maxContribution: 50_000_000,
    },
  },
})
const signedOut = {
  ok: false,
  error: { code: "UNAUTHENTICATED", message: "Your session has ended." },
}

beforeEach(() => {
  vi.clearAllMocks()
  fake = createFakeDb()
  authoriseUser.mockResolvedValue({ ok: true, data: user })
  authoriseWedding.mockResolvedValue(session())
  getWeddingContextForUser.mockResolvedValue(null)
})

describe("wedding actions", () => {
  it("validate input on the server before checking the session or touching data", async () => {
    const result = await saveCoupleAction({
      partnerOneName: "",
      partnerTwoName: "Priya",
      profileImage: null,
    })
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(authoriseUser).not.toHaveBeenCalled()
    expect(fake.queries).toHaveLength(0)
  })

  it("refuse signed-out callers", async () => {
    authoriseWedding.mockResolvedValue(signedOut)
    expect(await saveDetailsAction({ weddingDate: "", city: "", venue: "", story: "" })).toEqual(
      signedOut
    )
    expect(await publishWeddingAction()).toEqual(signedOut)
    expect(fake.queries).toHaveLength(0)
    expect(refresh).not.toHaveBeenCalled()
  })

  it("create the wedding on step 2 and continue to step 3", async () => {
    fake = createFakeDb({
      rpc: () => ({ data: "rahul-priya" }),
      from: () => ({ data: { id: WEDDING_ID } }),
    })
    const result = await saveCoupleAction({
      partnerOneName: "Rahul",
      partnerTwoName: "Priya",
      profileImage: null,
    })
    expect(result).toEqual({ ok: true, data: { next: "/onboarding/details" } })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it("refresh the cached guest page whenever the couple changes it", async () => {
    fake = createFakeDb({ from: () => ({ data: { id: WEDDING_ID } }) })
    const result = await saveDetailsAction({
      weddingDate: "2027-02-20",
      city: "Jaipur",
      venue: "",
      story: "",
    })
    expect(result.ok).toBe(true)
    expect(updateTag).toHaveBeenCalledWith(`wedding:${WEDDING_ID}`)
    expect(updateTag).toHaveBeenCalledWith("wedding-slug:rahul-priya")
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  it("refresh the guest page (and sitemap) when a wedding is published", async () => {
    fake = createFakeDb({
      from: (query) =>
        query.table === "wishlist_items" ? { data: null, count: 1 } : { data: { id: WEDDING_ID } },
    })
    const result = await publishWeddingAction()
    expect(result).toEqual({ ok: true, data: undefined })
    expect(updateTag).toHaveBeenCalledWith(`wedding:${WEDDING_ID}`)
    expect(updateTag).toHaveBeenCalledWith("sitemap:weddings")
    // The "your page is live" notification is scheduled after the response.
    await vi.waitFor(() => expect(notifyWeddingPublished).toHaveBeenCalledWith(WEDDING_ID))
  })

  it("never let an editor publish", async () => {
    authoriseWedding.mockResolvedValue(session("editor"))
    expect(await publishWeddingAction()).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
    expect(refresh).not.toHaveBeenCalled()
  })

  it("only skip the first-item step once an item exists", async () => {
    fake = createFakeDb({ from: (query) => (query.op === "select" ? { count: 0 } : undefined) })
    expect(await continueOnboardingAction(5)).toMatchObject({
      ok: false,
      error: { code: "CONFLICT" },
    })
    expect(await continueOnboardingAction(3)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    })
  })
})

describe("wishlist actions", () => {
  it("reject malformed ids before any lookup", async () => {
    expect(await removeWishlistItemAction("../other-wedding")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    })
    expect(await reorderWishlistAction([])).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    })
    expect(authoriseWedding).not.toHaveBeenCalled()
  })

  it("reject invalid amounts before saving", async () => {
    const result = await saveWishlistItemAction({
      itemType: "cash",
      title: "Honeymoon",
      description: "",
      categoryId: "",
      imageUrl: null,
      isPublic: true,
      suggestedAmounts: [],
      targetAmount: "-500",
      allowContributions: true,
      allowOverfunding: false,
    })
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", fields: { targetAmount: expect.any(Array) } },
    })
    expect(authoriseWedding).not.toHaveBeenCalled()
  })
})
