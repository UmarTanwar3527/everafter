import "server-only"

import { cache } from "react"

import {
  mapPublicWedding,
  mapPublicWishlistItem,
  type PublicWeddingView,
} from "@/features/weddings/public-view"
import { mapWedding, pickPrimaryMembership, toMemberRole } from "@/features/weddings/mappers"
import type { WeddingContext } from "@/features/weddings/types"
import type { Paise } from "@/lib/money"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { createSupabasePublicClient } from "@/lib/supabase/public"
import { createSupabaseServerClient } from "@/lib/supabase/server"

/**
 * Server-side reads for the couple's dashboard. They run as the signed-in user, so Postgres RLS and
 * the member checks inside each function decide what is returned. Unexpected failures throw and are
 * handled by the nearest error boundary; callers authorise with the DAL (requireWedding) first.
 */

class QueryError extends Error {
  constructor(operation: string, code: string | undefined) {
    super(`Could not ${operation} (${code ?? "unknown"})`)
    this.name = "QueryError"
  }
}

/** The signed-in user's wedding and role, or null before onboarding creates one. Memoised per request. */
export const getWeddingContextForUser = cache(
  async (userId: string): Promise<WeddingContext | null> => {
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase
      .from("wedding_members")
      .select("role, created_at, weddings(*)")
      .eq("user_id", userId)
    if (error) throw new QueryError("load your wedding", error.code)

    const primary = pickPrimaryMembership(data ?? [])
    const role = primary ? toMemberRole(primary.role) : null
    if (!primary?.weddings || !role) return null
    return { role, wedding: mapWedding(primary.weddings) }
  }
)

export interface WeddingStats {
  totalRaised: Paise
  contributionCount: number
  contributorCount: number
  itemCount: number
  dreamCount: number
  dreamsFunded: number
  remainingFunding: Paise
  giftCount: number
  giftsReserved: number
  giftsPurchased: number
  includesTestData: boolean
}

export async function getWeddingStats(weddingId: string): Promise<WeddingStats> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .rpc("get_wedding_stats", { p_wedding_id: weddingId })
    .maybeSingle()
  if (error) throw new QueryError("load your statistics", error.code)
  return {
    totalRaised: Number(data?.total_raised ?? 0),
    contributionCount: data?.contribution_count ?? 0,
    contributorCount: data?.contributor_count ?? 0,
    itemCount: data?.item_count ?? 0,
    dreamCount: data?.dream_count ?? 0,
    dreamsFunded: data?.dreams_funded ?? 0,
    remainingFunding: Number(data?.remaining_funding ?? 0),
    giftCount: data?.gift_count ?? 0,
    giftsReserved: data?.gifts_reserved ?? 0,
    giftsPurchased: data?.gifts_purchased ?? 0,
    includesTestData: data?.includes_test_data ?? false,
  }
}

export type ActivityKind = "contribution" | "gift_reserved" | "gift_purchased"

export interface ActivityEntry {
  kind: ActivityKind
  occurredAt: string
  itemId: string
  itemTitle: string
  guestName: string
  isAnonymous: boolean
  /** Verified amount net of refunds; null for gift events. */
  amount: Paise | null
  message: string | null
  isTest: boolean
}

const ACTIVITY_KINDS: readonly ActivityKind[] = ["contribution", "gift_reserved", "gift_purchased"]

export async function getWeddingActivity(weddingId: string, limit = 8): Promise<ActivityEntry[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("get_wedding_activity", {
    p_wedding_id: weddingId,
    p_limit: limit,
  })
  if (error) throw new QueryError("load recent activity", error.code)
  return (data ?? [])
    .filter((row) => (ACTIVITY_KINDS as readonly string[]).includes(row.kind))
    .map((row) => ({
      kind: row.kind as ActivityKind,
      occurredAt: row.occurred_at,
      itemId: row.item_id,
      itemTitle: row.item_title,
      guestName: row.guest_name,
      isAnonymous: row.is_anonymous,
      amount: row.amount === null || row.amount === undefined ? null : Number(row.amount),
      message: row.message ?? null,
      isTest: row.is_test,
    }))
}

/** What guests will see, for any status — the couple's preview. */
export async function getWeddingPreview(weddingId: string): Promise<PublicWeddingView | null> {
  const supabase = await createSupabaseServerClient()
  const [wedding, items] = await Promise.all([
    supabase.rpc("get_wedding_preview", { p_wedding_id: weddingId }).maybeSingle(),
    supabase.rpc("get_wishlist_preview", { p_wedding_id: weddingId }),
  ])
  if (wedding.error) throw new QueryError("load your preview", wedding.error.code)
  if (items.error) throw new QueryError("load your preview", items.error.code)
  if (!wedding.data) return null
  return {
    wedding: mapPublicWedding(wedding.data),
    items: (items.data ?? []).map(mapPublicWishlistItem),
  }
}

/**
 * A published, public wedding for guests (no session). Null when missing, draft, private or suspended.
 * Memoised per request so metadata and the page share one lookup.
 */
export const getPublicWeddingView = cache(
  async (slug: string): Promise<PublicWeddingView | null> => {
    if (!isSupabaseConfigured()) return null
    const supabase = createSupabasePublicClient()
    const wedding = await supabase.rpc("get_public_wedding", { p_slug: slug }).maybeSingle()
    if (wedding.error) throw new QueryError("load this wedding", wedding.error.code)
    if (!wedding.data) return null
    const items = await supabase.rpc("get_public_wishlist", { p_wedding_id: wedding.data.id })
    if (items.error) throw new QueryError("load this wishlist", items.error.code)
    return {
      wedding: mapPublicWedding(wedding.data),
      items: (items.data ?? []).map(mapPublicWishlistItem),
    }
  }
)

export type ContributionStatus =
  "pending" | "paid" | "failed" | "refunded" | "partially_refunded" | "expired"

export interface ContributionRecord {
  id: string
  itemTitle: string
  guestName: string
  guestEmail: string
  amount: Paise
  refundedAmount: Paise
  message: string | null
  isAnonymous: boolean
  status: ContributionStatus
  isTest: boolean
  paidAt: string | null
  createdAt: string
}

export const CONTRIBUTION_PAGE_SIZE = 200

export async function getContributions(weddingId: string): Promise<ContributionRecord[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("contributions")
    .select(
      "id, guest_name, guest_email, amount, refunded_amount, message, is_anonymous, status, is_test, paid_at, created_at, wishlist_items(title)"
    )
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: false })
    .limit(CONTRIBUTION_PAGE_SIZE)
  if (error) throw new QueryError("load contributions", error.code)
  return (data ?? []).map((row) => ({
    id: row.id,
    itemTitle: row.wishlist_items?.title ?? "Removed item",
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    amount: Number(row.amount),
    refundedAmount: Number(row.refunded_amount),
    message: row.message ?? null,
    isAnonymous: row.is_anonymous,
    status: row.status as ContributionStatus,
    isTest: row.is_test,
    paidAt: row.paid_at ?? null,
    createdAt: row.created_at,
  }))
}

export type ReservationStatus = "reserved" | "purchased" | "cancelled" | "expired"

export interface ReservationRecord {
  id: string
  itemId: string
  guestName: string
  guestEmail: string
  status: ReservationStatus
  expiresAt: string
  purchasedAt: string | null
  cancelledAt: string | null
  createdAt: string
}

export async function getGiftReservations(weddingId: string): Promise<ReservationRecord[]> {
  const supabase = await createSupabaseServerClient()
  // Explicit columns: the token hash is never granted to signed-in users.
  const { data, error } = await supabase
    .from("gift_reservations")
    .select(
      "id, wishlist_item_id, guest_name, guest_email, status, expires_at, purchased_at, cancelled_at, created_at"
    )
    .eq("wedding_id", weddingId)
    .order("created_at", { ascending: false })
  if (error) throw new QueryError("load gift reservations", error.code)
  return (data ?? []).map((row) => ({
    id: row.id,
    itemId: row.wishlist_item_id,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    status: row.status as ReservationStatus,
    expiresAt: row.expires_at,
    purchasedAt: row.purchased_at ?? null,
    cancelledAt: row.cancelled_at ?? null,
    createdAt: row.created_at,
  }))
}
