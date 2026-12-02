import type { Route } from "next"

import type { Paise } from "@/lib/money"

export type MemberRole = "owner" | "partner" | "editor"
export type WeddingStatus = "draft" | "published" | "archived"

export interface WeddingPrivacy {
  showDate: boolean
  showVenue: boolean
  showCity: boolean
  showContributorNames: boolean
  showContributionAmounts: boolean
  showGuestMessages: boolean
  allowAnonymous: boolean
  allowSearchIndexing: boolean
}

/** A wedding as its members see it in the dashboard. */
export interface Wedding {
  id: string
  ownerId: string
  slug: string
  title: string | null
  partnerOneName: string
  partnerTwoName: string
  coverImage: string | null
  profileImage: string | null
  story: string | null
  welcomeMessage: string | null
  /** ISO date (YYYY-MM-DD). */
  weddingDate: string | null
  venue: string | null
  city: string | null
  status: WeddingStatus
  isPublic: boolean
  /** Furthest onboarding step the couple has unlocked (1–7). */
  onboardingStep: number
  privacy: WeddingPrivacy
  minContribution: Paise
  maxContribution: Paise
  publishedAt: string | null
  suspendedAt: string | null
  updatedAt: string
}

/** The current user's wedding and their role in it. */
export interface WeddingContext {
  wedding: Wedding
  role: MemberRole
}

export function coupleNames(wedding: Pick<Wedding, "partnerOneName" | "partnerTwoName">): string {
  return `${wedding.partnerOneName} & ${wedding.partnerTwoName}`
}

export function weddingDisplayTitle(
  wedding: Pick<Wedding, "title" | "partnerOneName" | "partnerTwoName">
): string {
  return wedding.title?.trim() || coupleNames(wedding)
}

/** Guests can open the page only when it is published, public and not suspended. */
export function isWeddingLive(
  wedding: Pick<Wedding, "status" | "isPublic" | "suspendedAt">
): boolean {
  return wedding.status === "published" && wedding.isPublic && !wedding.suspendedAt
}

/** Editors may change content; only the couple may publish, unpublish or change the address. */
export function canManagePublishing(role: MemberRole): boolean {
  return role === "owner" || role === "partner"
}

export function publicWeddingPath(slug: string): Route {
  return `/w/${slug}` as Route
}

/** Guest-facing pages for one wishlist item. */
export function dreamPath(slug: string, itemId: string): Route {
  return `/w/${slug}/dream/${itemId}` as Route
}

export function contributePath(itemId: string): Route {
  return `/contribute/${itemId}` as Route
}

export function reservePath(itemId: string): Route {
  return `/reserve/${itemId}` as Route
}
