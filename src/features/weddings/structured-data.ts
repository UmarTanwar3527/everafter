import type { PublicWedding } from "@/features/weddings/public-view"
import { coupleNames, publicWeddingPath } from "@/features/weddings/types"
import { siteConfig } from "@/config/site"

/**
 * schema.org Event for a wedding page (brief §25: structured data where appropriate). Only rendered for
 * couples who allow search indexing, and only with details they chose to show. Output is safe to place
 * in a <script> tag: "<" is escaped so user text cannot close the element.
 */
export function weddingJsonLd(wedding: PublicWedding): string {
  const names = coupleNames(wedding)
  const place = [wedding.venue, wedding.city].filter(Boolean).join(", ")
  const data = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: wedding.title?.trim() || `The wedding of ${names}`,
    description: wedding.welcomeMessage ?? `${names} are getting married.`,
    url: new URL(publicWeddingPath(wedding.slug), siteConfig.url).toString(),
    eventStatus: "https://schema.org/EventScheduled",
    ...(wedding.weddingDate ? { startDate: wedding.weddingDate } : {}),
    ...(place
      ? {
          location: {
            "@type": "Place",
            name: wedding.venue ?? wedding.city,
            ...(wedding.city
              ? {
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: wedding.city,
                    addressCountry: "IN",
                  },
                }
              : {}),
          },
        }
      : {}),
    organizer: [
      { "@type": "Person", name: wedding.partnerOneName },
      { "@type": "Person", name: wedding.partnerTwoName },
    ],
  }
  return JSON.stringify(data).replace(/</g, "\\u003c")
}
