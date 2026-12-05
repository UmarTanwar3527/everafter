import "server-only"

import { cache } from "react"

import {
  mapPublicBlessing,
  mapPublicWedding,
  mapPublicWishlistItem,
  type PublicBlessing,
  type PublicWeddingView,
} from "@/features/weddings/public-view"
import { mapWedding, pickPrimaryMembership, toMemberRole } from "@/features/weddings/mappers"
import { readSelectedWeddingId } from "@/features/weddings/selection"
import {
  weddingDisplayTitle,
  type MemberRole,
  type WeddingContext,
} from "@/features/weddings/types"
import type { Paise } from "@/lib/money"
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

/**
 * The signed-in user's wedding and role, or null before onboarding creates one. With several
 * weddings, the one chosen in the wedding switcher (see selection.ts). Memoised per request.
 */
export const getWeddingContextForUser = cache(
  async (userId: string): Promise<WeddingContext | null> => {
    const supabase = await createSupabaseServerClient()
    const [{ data, error }, selectedWeddingId] = await Promise.all([
      supabase
        .from("wedding_members")
        .select("wedding_id, role, created_at, weddings(*)")
        .eq("user_id", userId),
      readSelectedWeddingId(),
    ])
    if (error) throw new QueryError("load your wedding", error.code)

    const primary = pickPrimaryMembership(data ?? [], selectedWeddingId)
    const role = primary ? toMemberRole(primary.role) : null
    if (!primary?.weddings || !role) return null
    return { role, wedding: mapWedding(primary.weddings) }
  }
)

export interface WeddingMembership {
  weddingId: string
  title: string
  role: MemberRole
}

/** Every wedding the user belongs to, for the wedding switcher. Memoised per request. */
export const getWeddingMemberships = cache(async (userId: string): Promise<WeddingMembership[]> => {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("wedding_members")
    .select("wedding_id, role, created_at, weddings(title, partner_one_name, partner_two_name)")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
  if (error) throw new QueryError("load your weddings", error.code)
  return (data ?? []).flatMap((row) => {
    const role = toMemberRole(row.role)
    if (!role || !row.weddings) return []
    return [
      {
        weddingId: row.wedding_id,
        role,
        title: weddingDisplayTitle({
          title: row.weddings.title ?? null,
          partnerOneName: row.weddings.partner_one_name,
          partnerTwoName: row.weddings.partner_two_name,
        }),
      },
    ]
  })
})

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

/** The couple's preview of the blessings wall — exactly what guests would see. */
export async function getBlessingsPreview(
  weddingId: string,
  limit = 24
): Promise<PublicBlessing[]> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("get_blessings_preview", {
    p_wedding_id: weddingId,
    p_limit: limit,
  })
  if (error) throw new QueryError("load your preview", error.code)
  return (data ?? []).map(mapPublicBlessing)
}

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

export const CONTRIBUTION_PAGE_SIZE = 50

/** One page of the wedding's contributions, newest first, with the total for page links. */
export async function getContributions(
  weddingId: string,
  page = 1
): Promise<{ records: ContributionRecord[]; total: number }> {
  const supabase = await createSupabaseServerClient()
  const from = (Math.max(1, page) - 1) * CONTRIBUTION_PAGE_SIZE
  const to = from + CONTRIBUTION_PAGE_SIZE - 1
  const { data, error, count } = await supabase
    .from("contributions")
    .select(
      "id, guest_name, guest_email, amount, refunded_amount, message, is_anonymous, status, is_test, paid_at, created_at, wishlist_items(title)",
      { count: "exact" }
    )
    .eq("wedding_id", weddingId)
    // The id breaks ties so rows never repeat or go missing between pages.
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to)
  if (error) throw new QueryError("load contributions", error.code)
  const records = (data ?? []).map((row) => ({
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
  return { records, total: count ?? records.length }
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
