import type { MetadataRoute } from "next"

import { siteConfig } from "@/config/site"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/dashboard",
        "/admin",
        "/api/",
        "/checkout",
        "/contribute",
        "/reserve",
        "/reservation",
      ],
    },
    sitemap: new URL("/sitemap.xml", siteConfig.url).toString(),
  }
}
