import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"
import { getIndexableWeddings } from "@/features/weddings/public-queries"
import { publicWeddingPath } from "@/features/weddings/types"

const marketingRoutes = [
  { path: "/", priority: 1 },
  { path: "/how-it-works", priority: 0.8 },
  { path: "/inspiration", priority: 0.8 },
  { path: "/about", priority: 0.6 },
  { path: "/faq", priority: 0.6 },
  { path: "/contact", priority: 0.4 },
  { path: "/privacy", priority: 0.2 },
  { path: "/terms", priority: 0.2 },
] as const

/**
 * Marketing pages plus wedding pages whose couples explicitly allow search engines (brief §25).
 * Every other wedding page is `noindex` and never listed here.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const weddings = await getIndexableWeddings().catch(() => [])
  return [
    ...marketingRoutes.map(({ path, priority }) => ({
      url: new URL(path, siteConfig.url).toString(),
      changeFrequency: "monthly" as const,
      priority,
    })),
    ...weddings.map((wedding) => ({
      url: new URL(publicWeddingPath(wedding.slug), siteConfig.url).toString(),
      lastModified: wedding.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ]
}
