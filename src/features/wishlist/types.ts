import type { Paise } from "@/lib/money"

export type ItemType = "cash" | "physical"
export type ItemStatus = "active" | "inactive" | "completed" | "archived"
export type GiftAvailability = "available" | "reserved" | "purchased"

export const ITEM_STATUSES: readonly ItemStatus[] = ["active", "inactive", "completed", "archived"]

/** A wishlist item as the couple manages it, with verified (never pending) funding. */
export interface DashboardItem {
  id: string
  itemType: ItemType
  title: string
  description: string | null
  categoryId: string | null
  categoryName: string | null
  imageUrl: string | null
  targetAmount: Paise | null
  productPrice: Paise | null
  externalUrl: string | null
  suggestedAmounts: Paise[]
  allowContributions: boolean
  allowOverfunding: boolean
  allowReservation: boolean
  isPublic: boolean
  status: ItemStatus
  sortOrder: number
  raisedAmount: Paise
  contributorCount: number
  availability: GiftAvailability | null
  /** Contributions or reservations exist: archive only, never delete. */
  hasHistory: boolean
}

export interface WishlistCategory {
  id: string
  slug: string
  name: string
}

/** The amount a fundable item is working towards: the dream's target or the gift's price. */
export function fundingTarget(
  item: Pick<DashboardItem, "itemType" | "targetAmount" | "productPrice">
): Paise | null {
  return item.itemType === "cash" ? item.targetAmount : item.productPrice
}

export function isFundable(item: Pick<DashboardItem, "itemType" | "allowContributions">): boolean {
  return item.itemType === "cash" || item.allowContributions
}

export const STATUS_LABELS: Record<ItemStatus, string> = {
  active: "Active",
  inactive: "Paused",
  completed: "Completed",
  archived: "Archived",
}
