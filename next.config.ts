import type { NextConfig } from "next"

type RemotePattern = Exclude<
  NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number],
  URL
>

const isProduction = process.env.NODE_ENV === "production"

/**
 * Wedding photos are served from the public `wedding-media` bucket of the configured Supabase project.
 * Only that bucket is allowed through the image optimiser.
 */
function supabaseMediaPattern(): RemotePattern[] {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  if (!raw) return []
  try {
    const url = new URL(raw)
    return [
      {
        protocol: url.protocol === "http:" ? "http" : "https",
        hostname: url.hostname,
        ...(url.port ? { port: url.port } : {}),
        pathname: "/storage/v1/object/public/wedding-media/**",
      },
    ]
  } catch {
    return []
  }
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  ...(isProduction
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  typedRoutes: true,
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    // Next 16 only allows quality 75 by default; we use a slightly lower value for large hero photography.
    qualities: [60, 75, 85],
    remotePatterns: supabaseMediaPattern(),
  },
  experimental: {
    serverActions: {
      // Photos are resized in the browser and capped at 4 MiB server-side; this leaves room for
      // multipart overhead. Keep it below the hosting platform's request limit (4.5 MB on Vercel).
      bodySizeLimit: "4.4mb",
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
