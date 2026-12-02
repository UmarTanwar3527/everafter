import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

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
 * Marketing pages only. Wedding pages are added in Phase 4 — and only those whose couples
 * explicitly allow search indexing.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return marketingRoutes.map(({ path, priority }) => ({
    url: new URL(path, siteConfig.url).toString(),
    changeFrequency: "monthly",
    priority,
  }))
}
