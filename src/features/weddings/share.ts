import { publicEnv } from "@/config/public-env"

/** Sharing helpers (PROJECT_BRIEF §19): plain wa.me links — no WhatsApp Business API needed. */

export function publicWeddingUrl(slug: string, appUrl: string = publicEnv.appUrl): string {
  return new URL(`/w/${encodeURIComponent(slug)}`, appUrl).toString()
}

export type ShareAudience = "couple" | "guest"

/**
 * WhatsApp message. The couple shares in their own voice (brief §19); a guest passing the page on
 * speaks about the couple instead.
 */
export function weddingShareMessage({
  coupleNames,
  url,
  from = "couple",
}: {
  coupleNames: string
  url: string
  from?: ShareAudience
}): string {
  if (from === "guest") {
    return [
      `${coupleNames} are getting married!`,
      "",
      "They've created a wedding wishlist where family and friends can help make their dreams come true.",
      "",
      `Take a look: ${url}`,
    ].join("\n")
  }
  return [
    "Hey! We're getting married and would love you to be part of our journey.",
    "",
    "We've created a little wishlist where you can help us make some dreams come true.",
    "",
    `Explore our wedding page: ${url}`,
    "",
    "With love,",
    coupleNames,
  ].join("\n")
}

export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}
