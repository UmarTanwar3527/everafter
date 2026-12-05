import type { MemberRole, Wedding, WeddingStatus } from "@/features/weddings/types"
import type { Database } from "@/types/database"

/**
 * Database rows → domain objects. Generated RPC types mark every column non-null, but Postgres returns
 * NULL for empty optional fields, so mappers normalise defensively.
 */

export type WeddingRow = Database["public"]["Tables"]["weddings"]["Row"]

const ROLES: readonly MemberRole[] = ["owner", "partner", "editor"]
const STATUSES: readonly WeddingStatus[] = ["draft", "published", "archived"]

export function toMemberRole(value: string): MemberRole | null {
  return (ROLES as readonly string[]).includes(value) ? (value as MemberRole) : null
}

export function mapWedding(row: WeddingRow): Wedding {
  return {
    id: row.id,
    ownerId: row.owner_id,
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
    status: (STATUSES as readonly string[]).includes(row.status)
      ? (row.status as WeddingStatus)
      : "draft",
    isPublic: row.is_public,
    onboardingStep: row.onboarding_step,
    privacy: {
      showDate: row.show_date,
      showVenue: row.show_venue,
      showCity: row.show_city,
      showContributorNames: row.show_contributor_names,
      showContributionAmounts: row.show_contribution_amounts,
      showGuestMessages: row.show_guest_messages,
      allowAnonymous: row.allow_anonymous,
      allowSearchIndexing: row.allow_search_indexing,
    },
    minContribution: Number(row.min_contribution),
    maxContribution: Number(row.max_contribution),
    publishedAt: row.published_at ?? null,
    suspendedAt: row.suspended_at ?? null,
    updatedAt: row.updated_at,
  }
}

/**
 * Members can belong to several weddings. The dashboard manages the one they chose with the wedding
 * switcher (when they still belong to it), otherwise the one where they hold the most rights.
 */
export function pickPrimaryMembership<
  T extends { role: string; created_at: string; wedding_id?: string },
>(memberships: T[], preferredWeddingId: string | null = null): T | null {
  const valid = memberships.filter((membership) => toMemberRole(membership.role) !== null)
  const preferred = preferredWeddingId
    ? valid.find((membership) => membership.wedding_id === preferredWeddingId)
    : undefined
  if (preferred) return preferred
  const ranked = valid.sort(
    (a, b) =>
      ROLES.indexOf(a.role as MemberRole) - ROLES.indexOf(b.role as MemberRole) ||
      a.created_at.localeCompare(b.created_at)
  )
  return ranked[0] ?? null
}
