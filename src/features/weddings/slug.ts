import { z } from "zod"

/**
 * Wedding page addresses: /w/<slug>. Rules mirror the database (weddings.slug checks and
 * private.is_reserved_slug in supabase/migrations/20261202120100_weddings.sql), which remains the
 * authority; this copy gives instant feedback in forms.
 */

export const SLUG_MIN = 3
export const SLUG_MAX = 60
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "checkout",
  "contact",
  "contribute",
  "dashboard",
  "everafter",
  "faq",
  "help",
  "login",
  "logout",
  "new",
  "privacy",
  "register",
  "reservation",
  "reserve",
  "settings",
  "signup",
  "support",
  "terms",
  "test",
  "w",
  "wedding",
  "www",
])

/** Used when names contain no Latin letters or digits (e.g. written in Devanagari). */
export const FALLBACK_SLUG_BASE = "our-wedding"

/** "Rahul & Priya" → "rahul-priya"; "Zoë Fernandes" → "zoe-fernandes". */
export function slugify(input: string, maxLength = SLUG_MAX): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  if (slug.length <= maxLength) return slug
  // Cut at a word boundary where possible.
  const cut = slug.slice(0, maxLength)
  const lastDash = cut.lastIndexOf("-")
  return (lastDash >= SLUG_MIN ? cut.slice(0, lastDash) : cut).replace(/-+$/, "")
}

export function isValidSlug(slug: string): boolean {
  return (
    slug.length >= SLUG_MIN &&
    slug.length <= SLUG_MAX &&
    SLUG_PATTERN.test(slug) &&
    !RESERVED_SLUGS.has(slug)
  )
}

/** The preferred address for a couple, e.g. "rahul-priya". */
export function coupleSlugBase(partnerOneName: string, partnerTwoName: string): string {
  const base = slugify(`${partnerOneName} ${partnerTwoName}`, SLUG_MAX - 5) // leave room for "-2027"
  return isValidSlug(base) ? base : FALLBACK_SLUG_BASE
}

/** Random lowercase suffix for when every friendly candidate is taken. */
export function randomSlugSuffix(length = 4, random: () => number = Math.random): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
  return Array.from({ length }, () => alphabet[Math.floor(random() * alphabet.length)]).join("")
}

/**
 * Ordered address suggestions: the names, then with the wedding year, then numbered, then random.
 * Duplicates are resolved by the database (`first_available_slug`), never by guessing client-side.
 */
export function slugCandidates(
  base: string,
  { year, random = Math.random }: { year?: number; random?: () => number } = {}
): string[] {
  const candidates = [
    base,
    ...(year ? [`${base}-${year}`] : []),
    ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${base}-${n}`),
    `${base}-${randomSlugSuffix(4, random)}`,
  ]
  return [...new Set(candidates.filter(isValidSlug))].slice(0, 20)
}

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(SLUG_MIN, `Use at least ${SLUG_MIN} characters`)
  .max(SLUG_MAX, `Use at most ${SLUG_MAX} characters`)
  .regex(SLUG_PATTERN, "Use lowercase letters, numbers and single hyphens only (e.g. rahul-priya)")
  .refine((slug) => !RESERVED_SLUGS.has(slug), "That address is reserved. Please choose another.")
