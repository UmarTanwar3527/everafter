import { describe, expect, it } from "vitest"

import { mapWedding, pickPrimaryMembership, type WeddingRow } from "@/features/weddings/mappers"
import {
  canOpenStep,
  isOnboardingComplete,
  resumeStep,
  stepPath,
  unlockAfter,
} from "@/features/weddings/onboarding"
import { mapPublicWishlistItem } from "@/features/weddings/public-view"
import { publicWeddingUrl, weddingShareMessage, whatsappShareUrl } from "@/features/weddings/share"
import {
  coupleSlugBase,
  FALLBACK_SLUG_BASE,
  isValidSlug,
  slugCandidates,
  slugify,
  slugSchema,
} from "@/features/weddings/slug"
import { canManagePublishing, isWeddingLive } from "@/features/weddings/types"

describe("slugs", () => {
  it.each([
    ["Rahul & Priya", "rahul-priya"],
    ["  Zoë   Fernandes ", "zoe-fernandes"],
    ["Ananya--Iyer!!", "ananya-iyer"],
    ["राहुल प्रिया", ""],
  ])("slugify(%j) → %j", (input, expected) => {
    expect(slugify(input)).toBe(expected)
  })

  it("cuts long names at a word boundary", () => {
    const slug = slugify("a".repeat(30) + " " + "b".repeat(40))
    expect(slug).toBe("a".repeat(30))
    expect(slug.length).toBeLessThanOrEqual(60)
  })

  it("builds the couple's preferred address, with a fallback for non-Latin names", () => {
    expect(coupleSlugBase("Rahul", "Priya")).toBe("rahul-priya")
    expect(coupleSlugBase("राहुल", "प्रिया")).toBe(FALLBACK_SLUG_BASE)
  })

  it("suggests unique, valid candidates in a sensible order", () => {
    const candidates = slugCandidates("rahul-priya", { year: 2027, random: () => 0 })
    expect(candidates.slice(0, 3)).toEqual(["rahul-priya", "rahul-priya-2027", "rahul-priya-2"])
    expect(candidates.at(-1)).toBe("rahul-priya-aaaa")
    expect(new Set(candidates).size).toBe(candidates.length)
    expect(candidates.every(isValidSlug)).toBe(true)
    expect(candidates.length).toBeLessThanOrEqual(20)
  })

  it("rejects reserved, malformed and out-of-range addresses", () => {
    expect(slugSchema.safeParse("dashboard").success).toBe(false)
    expect(slugSchema.safeParse("ab").success).toBe(false)
    expect(slugSchema.safeParse("rahul--priya").success).toBe(false)
    expect(slugSchema.safeParse("-rahul").success).toBe(false)
    expect(slugSchema.parse("  Rahul-Priya ")).toBe("rahul-priya")
  })
})

describe("onboarding steps", () => {
  it("starts at step 2 before the wedding exists and resumes at the furthest step", () => {
    expect(resumeStep(null)).toBe(2)
    expect(resumeStep(1)).toBe(2)
    expect(resumeStep(5)).toBe(5)
    expect(resumeStep(99)).toBe(7)
  })

  it("only opens steps that have been unlocked", () => {
    expect(canOpenStep(2, null)).toBe(true)
    expect(canOpenStep(3, null)).toBe(false)
    expect(canOpenStep(4, 5)).toBe(true)
    expect(canOpenStep(6, 5)).toBe(false)
  })

  it("never moves progress backwards when an earlier step is saved again", () => {
    expect(unlockAfter(3, 3)).toBe(4)
    expect(unlockAfter(3, 6)).toBe(6)
    expect(unlockAfter(6, 6)).toBe(7)
    expect(unlockAfter(7, 7)).toBe(7)
  })

  it("maps steps to their pages", () => {
    expect(stepPath(2)).toBe("/onboarding/couple")
    expect(stepPath(7)).toBe("/onboarding/publish")
    expect(isOnboardingComplete(7)).toBe(true)
    expect(isOnboardingComplete(6)).toBe(false)
  })
})

describe("sharing", () => {
  it("builds the public URL from the app URL", () => {
    expect(publicWeddingUrl("rahul-priya", "https://everafter.example")).toBe(
      "https://everafter.example/w/rahul-priya"
    )
  })

  it("uses the couple's names and link in the brief's WhatsApp message", () => {
    const message = weddingShareMessage({
      coupleNames: "Rahul & Priya",
      url: "https://everafter.example/w/rahul-priya",
    })
    expect(message).toContain("We're getting married")
    expect(message).toContain("Explore our wedding page: https://everafter.example/w/rahul-priya")
    expect(message.endsWith("With love,\nRahul & Priya")).toBe(true)
  })

  it("speaks about the couple when a guest shares", () => {
    const message = weddingShareMessage({ coupleNames: "Rahul & Priya", url: "u", from: "guest" })
    expect(message.startsWith("Rahul & Priya are getting married!")).toBe(true)
    expect(message).not.toContain("We're getting married")
  })

  it("encodes the message for wa.me", () => {
    expect(whatsappShareUrl("Hi & bye\nhttps://x.example/w/a?b=1")).toBe(
      "https://wa.me/?text=Hi%20%26%20bye%0Ahttps%3A%2F%2Fx.example%2Fw%2Fa%3Fb%3D1"
    )
  })
})

const weddingRow: WeddingRow = {
  id: "w1",
  owner_id: "u1",
  slug: "rahul-priya",
  title: null,
  partner_one_name: "Rahul",
  partner_two_name: "Priya",
  cover_image: null,
  profile_image: null,
  story: null,
  welcome_message: null,
  wedding_date: "2027-02-20",
  venue: null,
  city: "Jaipur",
  currency: "INR",
  status: "published",
  is_public: true,
  onboarding_step: 7,
  show_date: true,
  show_venue: false,
  show_city: true,
  show_contributor_names: true,
  show_contribution_amounts: false,
  show_guest_messages: false,
  allow_anonymous: true,
  allow_search_indexing: false,
  min_contribution: 10100,
  max_contribution: 50000000,
  published_at: "2026-12-01T00:00:00Z",
  suspended_at: null,
  suspension_reason: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
}

describe("wedding mapping and rules", () => {
  it("maps rows to the domain model", () => {
    const wedding = mapWedding(weddingRow)
    expect(wedding).toMatchObject({
      slug: "rahul-priya",
      status: "published",
      privacy: { showVenue: false, showContributionAmounts: false },
      minContribution: 10100,
    })
    expect(isWeddingLive(wedding)).toBe(true)
    expect(isWeddingLive({ ...wedding, suspendedAt: "2026-12-02T00:00:00Z" })).toBe(false)
    expect(isWeddingLive({ ...wedding, status: "draft" })).toBe(false)
  })

  it("manages the wedding where the user holds the most rights", () => {
    const primary = pickPrimaryMembership([
      { role: "editor", created_at: "2026-01-01" },
      { role: "partner", created_at: "2026-03-01" },
      { role: "owner", created_at: "2026-06-01" },
      { role: "unknown", created_at: "2025-01-01" },
    ])
    expect(primary?.role).toBe("owner")
    expect(pickPrimaryMembership([])).toBeNull()
  })

  it("manages the wedding chosen in the switcher while the user still belongs to it", () => {
    const memberships = [
      { wedding_id: "own", role: "owner", created_at: "2026-01-01" },
      { wedding_id: "helping", role: "editor", created_at: "2026-02-01" },
    ]
    expect(pickPrimaryMembership(memberships, "helping")?.wedding_id).toBe("helping")
    // A stale or tampered choice falls back to the most rights.
    expect(pickPrimaryMembership(memberships, "someone-else")?.wedding_id).toBe("own")
    expect(pickPrimaryMembership(memberships, null)?.wedding_id).toBe("own")
  })

  it("lets only the couple publish", () => {
    expect(canManagePublishing("owner")).toBe(true)
    expect(canManagePublishing("partner")).toBe(true)
    expect(canManagePublishing("editor")).toBe(false)
  })

  it("keeps private amounts private when mapping the guest view", () => {
    const item = mapPublicWishlistItem({
      id: "i1",
      item_type: "cash",
      title: "Singapore Honeymoon",
      description: null as unknown as string,
      category_slug: "honeymoon-travel",
      category_name: "Honeymoon & Travel",
      image_url: null as unknown as string,
      target_amount: 15000000,
      product_price: null as unknown as number,
      external_url: null as unknown as string,
      suggested_amounts: [10100],
      allow_contributions: true,
      allow_overfunding: false,
      allow_reservation: false,
      status: "active",
      sort_order: 10,
      raised_amount: null as unknown as number,
      funded_percent: 15,
      contributor_count: null as unknown as number,
      availability: null as unknown as string,
    })
    expect(item).toMatchObject({
      raisedAmount: null,
      fundedPercent: 15,
      contributorCount: null,
      availability: null,
      productPrice: null,
    })
  })
})
