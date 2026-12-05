import "server-only"

import type { Paise } from "@/lib/money"
import { containsPattern } from "@/lib/search-params"
import { createSupabaseServerClient } from "@/lib/supabase/server"
import { sqlNullable } from "@/lib/supabase/rpc"

/**
 * Admin reads. They run as the signed-in administrator: RLS grants admins read access to platform
 * tables, and the admin_* functions check the role again. Searches use parameterised database
 * functions — user input is never spliced into filter strings.
 */

export const ADMIN_PAGE_SIZE = 25

class AdminQueryError extends Error {
  constructor(operation: string, code: string | undefined) {
    super(`Could not ${operation} (${code ?? "unknown"})`)
    this.name = "AdminQueryError"
  }
}

export interface Paged<T> {
  rows: T[]
  total: number
  page: number
  pageCount: number
}

function paged<T>(rows: T[], total: number, page: number): Paged<T> {
  return { rows, total, page, pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) }
}

const offsetFor = (page: number) => (Math.max(1, page) - 1) * ADMIN_PAGE_SIZE

// --- Overview -------------------------------------------------------------------------------------

export interface AdminOverview {
  totalUsers: number
  suspendedUsers: number
  totalWeddings: number
  publishedWeddings: number
  suspendedWeddings: number
  verifiedVolume: Paise
  refundedVolume: Paise
  verifiedContributions: number
  pendingPayments: number
  failedPayments: number
  flaggedContributions: number
  activeReservations: number
  openReports: number
  failedWebhooks: number
  failedEmails: number
  /** Guest convenience fees on verified (non-test) contributions, before Razorpay's charges. */
  feesCollected: Paise
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("admin_overview").maybeSingle()
  if (error || !data) throw new AdminQueryError("load the overview", error?.code)
  return {
    totalUsers: data.total_users,
    suspendedUsers: data.suspended_users,
    totalWeddings: data.total_weddings,
    publishedWeddings: data.published_weddings,
    suspendedWeddings: data.suspended_weddings,
    verifiedVolume: Number(data.verified_volume),
    refundedVolume: Number(data.refunded_volume),
    verifiedContributions: data.verified_contributions,
    pendingPayments: data.pending_payments,
    failedPayments: data.failed_payments,
    flaggedContributions: data.flagged_contributions,
    activeReservations: data.active_reservations,
    openReports: data.open_reports,
    failedWebhooks: data.failed_webhooks,
    failedEmails: data.failed_emails,
    feesCollected: Number(data.fees_collected),
  }
}

// --- Users ----------------------------------------------------------------------------------------

export interface AdminUserRow {
  id: string
  fullName: string | null
  email: string | null
  status: "active" | "suspended"
  suspendedAt: string | null
  suspensionReason: string | null
  createdAt: string
  weddingCount: number
  adminRole: string | null
}

export async function searchUsers(input: {
  q: string
  status: "active" | "suspended" | null
  page: number
}): Promise<Paged<AdminUserRow>> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("admin_search_users", {
    p_query: input.q,
    p_status: sqlNullable(input.status),
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offsetFor(input.page),
  })
  if (error) throw new AdminQueryError("search users", error.code)
  const rows = (data ?? []).map((row) => ({
    id: row.id,
    fullName: row.full_name ?? null,
    email: row.email ?? null,
    status: row.status === "suspended" ? ("suspended" as const) : ("active" as const),
    suspendedAt: row.suspended_at ?? null,
    suspensionReason: row.suspension_reason ?? null,
    createdAt: row.created_at,
    weddingCount: row.wedding_count,
    adminRole: row.admin_role ?? null,
  }))
  return paged(rows, Number(data?.[0]?.total_count ?? 0), input.page)
}

export async function getUserDetail(userId: string) {
  const supabase = await createSupabaseServerClient()
  const [profile, memberships, actions, role] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, full_name, email, phone, status, suspended_at, suspension_reason, created_at, updated_at"
      )
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("wedding_members")
      .select(
        "role, created_at, weddings(id, slug, partner_one_name, partner_two_name, status, is_public, suspended_at)"
      )
      .eq("user_id", userId),
    supabase
      .from("admin_actions")
      .select("id, action, reason, created_at, admin_id")
      .eq("target_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("admin_users").select("role").eq("user_id", userId).maybeSingle(),
  ])
  if (profile.error) throw new AdminQueryError("load the user", profile.error.code)
  if (!profile.data) return null
  return {
    profile: profile.data,
    memberships: (memberships.data ?? []).filter((row) => row.weddings),
    actions: actions.data ?? [],
    adminRole: role.data?.role ?? null,
  }
}

// --- Weddings -------------------------------------------------------------------------------------

export interface AdminWeddingRow {
  id: string
  slug: string
  title: string | null
  names: string
  status: string
  isPublic: boolean
  suspendedAt: string | null
  suspensionReason: string | null
  ownerId: string
  ownerEmail: string | null
  city: string | null
  weddingDate: string | null
  createdAt: string
  itemCount: number
  verifiedVolume: Paise
  openReports: number
}

export async function searchWeddings(input: {
  q: string
  filter: "published" | "draft" | "suspended" | null
  page: number
}): Promise<Paged<AdminWeddingRow>> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("admin_search_weddings", {
    p_query: input.q,
    p_filter: sqlNullable(input.filter),
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offsetFor(input.page),
  })
  if (error) throw new AdminQueryError("search weddings", error.code)
  const rows = (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title ?? null,
    names: `${row.partner_one_name} & ${row.partner_two_name}`,
    status: row.status,
    isPublic: row.is_public,
    suspendedAt: row.suspended_at ?? null,
    suspensionReason: row.suspension_reason ?? null,
    ownerId: row.owner_id,
    ownerEmail: row.owner_email ?? null,
    city: row.city ?? null,
    weddingDate: row.wedding_date ?? null,
    createdAt: row.created_at,
    itemCount: row.item_count,
    verifiedVolume: Number(row.verified_volume),
    openReports: row.open_reports,
  }))
  return paged(rows, Number(data?.[0]?.total_count ?? 0), input.page)
}

export async function getWeddingDetail(weddingId: string) {
  const supabase = await createSupabaseServerClient()
  const [wedding, members, items, reports, actions, contributions] = await Promise.all([
    supabase.from("weddings").select("*").eq("id", weddingId).maybeSingle(),
    supabase
      .from("wedding_members")
      .select("role, user_id, profiles(full_name, email, status)")
      .eq("wedding_id", weddingId),
    supabase
      .from("wishlist_items")
      .select(
        "id, title, description, item_type, status, is_public, target_amount, product_price, external_url, image_url"
      )
      .eq("wedding_id", weddingId)
      .order("sort_order"),
    supabase
      .from("reports")
      .select("id, reason, description, status, created_at, resolution_notes")
      .eq("wedding_id", weddingId)
      .order("created_at", { ascending: false }),
    supabase
      .from("admin_actions")
      .select("id, action, reason, created_at")
      .eq("target_id", weddingId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("contributions")
      .select("amount, refunded_amount, status, is_test")
      .eq("wedding_id", weddingId),
  ])
  if (wedding.error) throw new AdminQueryError("load the wedding", wedding.error.code)
  if (!wedding.data) return null
  const verified = (contributions.data ?? []).filter(
    (row) => row.status === "paid" || row.status === "partially_refunded"
  )
  return {
    wedding: wedding.data,
    members: members.data ?? [],
    items: items.data ?? [],
    reports: reports.data ?? [],
    actions: actions.data ?? [],
    totals: {
      verifiedCount: verified.length,
      verifiedVolume: verified.reduce(
        (sum, row) => sum + Number(row.amount) - Number(row.refunded_amount),
        0
      ),
      includesTest: verified.some((row) => row.is_test),
    },
  }
}

// --- Payments and contributions -------------------------------------------------------------------

export interface AdminPaymentRow {
  paymentId: string
  provider: string
  providerOrderId: string
  providerPaymentId: string | null
  paymentStatus: string
  amount: Paise
  method: string | null
  failureReason: string | null
  isTest: boolean
  createdAt: string
  capturedAt: string | null
  contributionId: string
  contributionStatus: string
  refundedAmount: Paise
  flaggedReason: string | null
  guestName: string
  guestEmail: string
  itemTitle: string
  weddingId: string
  weddingSlug: string
  refundCount: number
}

export async function searchPayments(input: {
  q: string
  status: string | null
  includeTest: boolean
  page: number
}): Promise<Paged<AdminPaymentRow>> {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase.rpc("admin_search_payments", {
    p_query: input.q,
    p_status: sqlNullable(input.status),
    p_include_test: input.includeTest,
    p_limit: ADMIN_PAGE_SIZE,
    p_offset: offsetFor(input.page),
  })
  if (error) throw new AdminQueryError("search payments", error.code)
  const rows = (data ?? []).map((row) => ({
    paymentId: row.payment_id,
    provider: row.provider,
    providerOrderId: row.provider_order_id,
    providerPaymentId: row.provider_payment_id ?? null,
    paymentStatus: row.payment_status,
    amount: Number(row.amount),
    method: row.method ?? null,
    failureReason: row.failure_reason ?? null,
    isTest: row.is_test,
    createdAt: row.created_at,
    capturedAt: row.captured_at ?? null,
    contributionId: row.contribution_id,
    contributionStatus: row.contribution_status,
    refundedAmount: Number(row.refunded_amount),
    flaggedReason: row.flagged_reason ?? null,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    itemTitle: row.item_title,
    weddingId: row.wedding_id,
    weddingSlug: row.wedding_slug,
    refundCount: row.refund_count,
  }))
  return paged(rows, Number(data?.[0]?.total_count ?? 0), input.page)
}

export async function getPaymentDetail(paymentId: string) {
  const supabase = await createSupabaseServerClient()
  const { data: payment, error } = await supabase
    .from("payments")
    .select(
      "id, provider, provider_order_id, provider_payment_id, amount, status, method, failure_reason, is_test, created_at, captured_at, contribution_id, contributions(id, guest_name, guest_email, amount, refunded_amount, status, message, is_anonymous, flagged_reason, paid_at, created_at, wedding_id, wishlist_items(title), weddings(slug, partner_one_name, partner_two_name))"
    )
    .eq("id", paymentId)
    .maybeSingle()
  if (error) throw new AdminQueryError("load the payment", error.code)
  if (!payment) return null
  const [history, refunds, actions] = await Promise.all([
    supabase
      .from("payment_status_history")
      .select("id, from_status, to_status, source, provider_event_id, created_at")
      .eq("payment_id", paymentId)
      .order("created_at"),
    supabase
      .from("refunds")
      .select("id, provider_refund_id, amount, status, reason, processed_at, created_at")
      .eq("payment_id", paymentId)
      .order("created_at"),
    supabase
      .from("admin_actions")
      .select("id, action, reason, created_at, metadata")
      .eq("target_id", payment.contribution_id)
      .order("created_at", { ascending: false }),
  ])
  return {
    payment,
    history: history.data ?? [],
    refunds: refunds.data ?? [],
    actions: actions.data ?? [],
  }
}

export async function listFailedEvents(limit = 20) {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("payment_events")
    .select("id, provider, provider_event_id, event_type, status, error, created_at, processed_at")
    .in("status", ["failed", "received"])
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) throw new AdminQueryError("load webhook events", error.code)
  return data ?? []
}

export async function listFailedEmails(limit = 20) {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("email_deliveries")
    .select("id, template, recipient_email, status, error, attempts, created_at")
    .eq("status", "failed")
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) throw new AdminQueryError("load email failures", error.code)
  return data ?? []
}

const CONTRIBUTION_FILTERS = [
  "paid",
  "pending",
  "failed",
  "expired",
  "refunded",
  "partially_refunded",
] as const
export type ContributionFilter = (typeof CONTRIBUTION_FILTERS)[number] | "flagged"

export async function listContributions(input: {
  email: string
  weddingId: string | null
  status: ContributionFilter | null
  includeTest: boolean
  page: number
}) {
  const supabase = await createSupabaseServerClient()
  let query = supabase
    .from("contributions")
    .select(
      "id, guest_name, guest_email, amount, refunded_amount, status, is_anonymous, is_test, flagged_reason, message, created_at, paid_at, wedding_id, wishlist_items(title), weddings(slug)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offsetFor(input.page), offsetFor(input.page) + ADMIN_PAGE_SIZE - 1)
  // Guest emails are stored lower-case; any part of the address matches.
  if (input.email) {
    query = query.ilike("guest_email", containsPattern(input.email.trim().toLowerCase()))
  }
  if (input.weddingId) query = query.eq("wedding_id", input.weddingId)
  if (input.status === "flagged") query = query.not("flagged_reason", "is", null)
  else if (input.status) query = query.eq("status", input.status)
  if (!input.includeTest) query = query.eq("is_test", false)
  const { data, error, count } = await query
  if (error) throw new AdminQueryError("load contributions", error.code)
  return paged(data ?? [], count ?? 0, input.page)
}

export const RESERVATION_FILTERS = ["reserved", "purchased", "cancelled", "expired"] as const

export async function listReservations(input: {
  status: (typeof RESERVATION_FILTERS)[number] | null
  page: number
}) {
  const supabase = await createSupabaseServerClient()
  // Explicit columns: the token hash is never readable through the API.
  let query = supabase
    .from("gift_reservations")
    .select(
      "id, guest_name, guest_email, status, expires_at, purchased_at, cancelled_at, created_at, reminder_sent_at, wishlist_items(title, product_price), weddings(slug, partner_one_name, partner_two_name)",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offsetFor(input.page), offsetFor(input.page) + ADMIN_PAGE_SIZE - 1)
  if (input.status) query = query.eq("status", input.status)
  const { data, error, count } = await query
  if (error) throw new AdminQueryError("load reservations", error.code)
  return paged(data ?? [], count ?? 0, input.page)
}

export const REPORT_FILTERS = ["open", "reviewing", "actioned", "dismissed"] as const

export async function listReports(status: (typeof REPORT_FILTERS)[number] | null) {
  const supabase = await createSupabaseServerClient()
  let query = supabase
    .from("reports")
    .select(
      "id, reason, description, reporter_email, status, created_at, reviewed_at, resolution_notes, wedding_id, weddings(slug, partner_one_name, partner_two_name, suspended_at)"
    )
    .order("created_at", { ascending: false })
    .limit(100)
  if (status) query = query.eq("status", status)
  const { data, error } = await query
  if (error) throw new AdminQueryError("load reports", error.code)
  return data ?? []
}

export async function listCategories() {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("wishlist_categories")
    .select("id, slug, name, sort_order, is_active")
    .order("sort_order")
  if (error) throw new AdminQueryError("load categories", error.code)
  return data ?? []
}

export async function listAdminActions(page: number) {
  const supabase = await createSupabaseServerClient()
  const { data, error, count } = await supabase
    .from("admin_actions")
    .select(
      "id, action, target_type, target_id, reason, metadata, created_at, profiles(full_name, email)",
      {
        count: "exact",
      }
    )
    .order("created_at", { ascending: false })
    .range(offsetFor(page), offsetFor(page) + ADMIN_PAGE_SIZE - 1)
  if (error) throw new AdminQueryError("load the audit log", error.code)
  return paged(data ?? [], count ?? 0, page)
}

export async function recentAdminActions(limit = 12) {
  const supabase = await createSupabaseServerClient()
  const { data, error } = await supabase
    .from("admin_actions")
    .select("id, action, target_type, target_id, reason, created_at, profiles(full_name, email)")
    .order("created_at", { ascending: false })
    .limit(limit)
  if (error) throw new AdminQueryError("load admin activity", error.code)
  return data ?? []
}

export { CONTRIBUTION_FILTERS }
