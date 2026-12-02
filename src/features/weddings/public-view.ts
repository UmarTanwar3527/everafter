import type { GiftAvailability } from "@/features/wishlist/types"
import type { Paise } from "@/lib/money"
import type { Database } from "@/types/database"

/**
 * The guest-facing view of a wedding — produced by the database with privacy settings already applied
 * (get_public_wedding / get_wedding_preview and get_public_wishlist / get_wishlist_preview). The public
 * page and the couple's preview render exactly this, so the preview never shows more than guests see.
 */

export interface PublicWedding {
  id: string
  slug: string
  title: string | null
  partnerOneName: string
  partnerTwoName: string
  coverImage: string | null
  profileImage: string | null
  story: string | null
  welcomeMessage: string | null
  /** Null when hidden by the couple. */
  weddingDate: string | null
  venue: string | null
  city: string | null
  showContributorNames: boolean
  showContributionAmounts: boolean
  showGuestMessages: boolean
  allowAnonymous: boolean
  allowSearchIndexing: boolean
  minContribution: Paise
  maxContribution: Paise
}

export interface PublicWishlistItem {
  id: string
  itemType: "cash" | "physical"
  title: string
  description: string | null
  categoryName: string | null
  imageUrl: string | null
  targetAmount: Paise | null
  productPrice: Paise | null
  externalUrl: string | null
  suggestedAmounts: Paise[]
  allowContributions: boolean
  allowOverfunding: boolean
  allowReservation: boolean
  status: "active" | "completed"
  /** Null when the couple keeps amounts private. */
  raisedAmount: Paise | null
  /** Always present for fundable items (0–100). */
  fundedPercent: number | null
  /** Null when the couple keeps contributor names private. */
  contributorCount: number | null
  availability: GiftAvailability | null
}

export interface PublicWeddingView {
  wedding: PublicWedding
  items: PublicWishlistItem[]
}

type WeddingRow = Database["public"]["Functions"]["get_public_wedding"]["Returns"][number]
type WishlistRow = Database["public"]["Functions"]["get_public_wishlist"]["Returns"][number]

const toPaise = (value: number | string | null | undefined): Paise | null =>
  value === null || value === undefined ? null : Number(value)

export function mapPublicWedding(row: WeddingRow): PublicWedding {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title ?? null,
    partnerOneName: row.partner_one_name,
    partnerTwoName: row.partner_two_name,
    coverImage: row.cover_image ?? null,
    profileImage: row.profile_image ?? null,
    story: row.story ?? null,
    welcomeMessage: row.welcome_message ?? null,
    weddingDate: row.wedding_date ?? null,
    venue: row.venue ?? null,
    city: row.city ?? null,
    showContributorNames: row.show_contributor_names,
    showContributionAmounts: row.show_contribution_amounts,
    showGuestMessages: row.show_guest_messages,
    allowAnonymous: row.allow_anonymous,
    allowSearchIndexing: row.allow_search_indexing,
    minContribution: Number(row.min_contribution),
    maxContribution: Number(row.max_contribution),
  }
}

const AVAILABILITY: readonly GiftAvailability[] = ["available", "reserved", "purchased"]

export function mapPublicWishlistItem(row: WishlistRow): PublicWishlistItem {
  const availability = row.availability ?? null
  return {
    id: row.id,
    itemType: row.item_type === "physical" ? "physical" : "cash",
    title: row.title,
    description: row.description ?? null,
    categoryName: row.category_name ?? null,
    imageUrl: row.image_url ?? null,
    targetAmount: toPaise(row.target_amount),
    productPrice: toPaise(row.product_price),
    externalUrl: row.external_url ?? null,
    suggestedAmounts: (row.suggested_amounts ?? []).map(Number),
    allowContributions: row.allow_contributions,
    allowOverfunding: row.allow_overfunding,
    allowReservation: row.allow_reservation,
    status: row.status === "completed" ? "completed" : "active",
    raisedAmount: toPaise(row.raised_amount),
    fundedPercent: row.funded_percent ?? null,
    contributorCount: row.contributor_count ?? null,
    availability:
      availability && (AVAILABILITY as readonly string[]).includes(availability)
        ? (availability as GiftAvailability)
        : null,
  }
}

/** One verified contribution as guests may see it (privacy settings applied by the database). */
export interface PublicBlessing {
  id: string
  itemId: string
  itemTitle: string
  /** Null when names are private or the guest chose anonymity. */
  displayName: string | null
  /** Null when the couple keeps messages private or the guest left none. */
  message: string | null
  /** Null when amounts are private or the guest chose anonymity. */
  amount: Paise | null
  givenAt: string
}

type BlessingRow = Database["public"]["Functions"]["get_public_blessings"]["Returns"][number]

export function mapPublicBlessing(row: BlessingRow): PublicBlessing {
  return {
    id: row.id,
    itemId: row.item_id,
    itemTitle: row.item_title,
    displayName: row.display_name ?? null,
    message: row.message ?? null,
    amount: toPaise(row.amount),
    givenAt: row.given_at,
  }
}
