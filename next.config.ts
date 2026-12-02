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

function originOf(value: string | undefined): string | null {
  if (!value?.trim()) return null
  try {
    return new URL(value.trim()).origin
  } catch {
    return null
  }
}

/**
 * Content-Security-Policy (no nonces, so pages stay static and cacheable). Scripts may come only from
 * this site and Razorpay Checkout; frames only from Razorpay; network calls only to this site, the
 * Supabase project, Razorpay and (if configured) the Sentry ingest host. 'unsafe-inline' scripts are
 * required by Next.js's inline bootstrap without nonces; everything else is locked down.
 * If Razorpay changes its domains, update RAZORPAY below and re-test checkout in test mode.
 */
function contentSecurityPolicy(): string {
  const supabase = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const sentry = originOf(process.env.NEXT_PUBLIC_SENTRY_DSN)
  const RAZORPAY = "https://*.razorpay.com"
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      RAZORPAY,
      ...(isProduction ? [] : ["'unsafe-eval'"]),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", RAZORPAY, ...(supabase ? [supabase] : [])],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      RAZORPAY,
      ...(supabase ? [supabase, supabase.replace(/^http/, "ws")] : []),
      ...(sentry ? [sentry] : []),
      ...(isProduction ? [] : ["ws:"]),
    ],
    "frame-src": [RAZORPAY],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    // HTTPS is enforced by Strict-Transport-Security in production.
  }
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ")
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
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
  // Fonts read from disk by the wedding Open Graph image route.
  outputFileTracingIncludes: {
    "/w/[slug]/opengraph-image": ["./src/assets/fonts/**"],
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
