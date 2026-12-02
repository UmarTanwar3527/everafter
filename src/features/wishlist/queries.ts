import "server-only"

import {
  ITEM_STATUSES,
  type DashboardItem,
  type GiftAvailability,
  type ItemStatus,
  type WishlistCategory,
} from "@/features/wishlist/types"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import type { Database } from "@/types/database"

type DashboardRow = Database["public"]["Functions"]["get_dashboard_wishlist"]["Returns"][number]

const AVAILABILITY: readonly GiftAvailability[] = ["available", "reserved", "purchased"]

export function mapDashboardItem(row: DashboardRow): DashboardItem {
  const availability = row.availability ?? null
  return {
    id: row.id,
    itemType: row.item_type === "physical" ? "physical" : "cash",
    title: row.title,
    description: row.description ?? null,
    categoryId: row.category_id ?? null,
    categoryName: row.category_name ?? null,
    imageUrl: row.image_url ?? null,
    targetAmount: row.target_amount === null ? null : Number(row.target_amount),
    productPrice: row.product_price === null ? null : Number(row.product_price),
    externalUrl: row.external_url ?? null,
    suggestedAmounts: (row.suggested_amounts ?? []).map(Number),
    allowContributions: row.allow_contributions,
    allowOverfunding: row.allow_overfunding,
    allowReservation: row.allow_reservation,
    isPublic: row.is_public,
    status: (ITEM_STATUSES as readonly string[]).includes(row.status)
      ? (row.status as ItemStatus)
      : "inactive",
    sortOrder: row.sort_order,
    raisedAmount: Number(row.raised_amount ?? 0),
    contributorCount: row.contributor_count ?? 0,
    availability:
      availability && (AVAILABILITY as readonly string[]).includes(availability)
        ? (availability as GiftAvailability)
        : null,
    hasHistory: row.has_history,
  }
}

/** Every item of the wedding (including hidden and archived), in display order, with verified funding. */
export async function getDashboardWishlist(weddingId: string): Promise<DashboardItem[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("get_dashboard_wishlist", { p_wedding_id: weddingId })
  if (error) throw new Error(`Could not load your wishlist (${error.code ?? "unknown"})`)
  return (data ?? []).map(mapDashboardItem)
}

export async function getDashboardItem(
  weddingId: string,
  itemId: string
): Promise<DashboardItem | null> {
  const items = await getDashboardWishlist(weddingId)
  return items.find((item) => item.id === itemId) ?? null
}

export async function getCategories(): Promise<WishlistCategory[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("wishlist_categories")
    .select("id, slug, name")
    .eq("is_active", true)
    .order("sort_order")
  if (error) throw new Error(`Could not load categories (${error.code ?? "unknown"})`)
  return data ?? []
}
