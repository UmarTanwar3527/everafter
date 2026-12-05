import "server-only"

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"

/**
 * Secret tokens for guest links (contribution receipts, gift reservations). The raw token exists only in
 * the guest's link and email; the database stores its SHA-256 hash, so a database leak cannot be turned
 * into working links.
 */

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

/** Development-only fallback; production refuses to start without APP_SECRET (src/config/env.ts). */
const DEVELOPMENT_SECRET = "everafter-development-secret-never-use-in-production"

/** 32 random bytes (256 bits), base64url-encoded: 43 URL-safe characters. */
export function createSecretToken(): string {
  return randomBytes(32).toString("base64url")
}

export type GuestTokenPurpose = "contribution" | "reservation" | "invitation"

/**
 * The secret token in a guest's link, derived from the record id with APP_SECRET (HMAC-SHA256,
 * 256 bits). Deriving rather than storing lets reminder and receipt emails include working links,
 * while the database keeps only the token's hash: a database leak alone cannot produce valid links.
 * Rotating APP_SECRET invalidates every outstanding guest link.
 */
export function deriveGuestToken(
  purpose: GuestTokenPurpose,
  id: string,
  secret: string = process.env.APP_SECRET?.trim() || DEVELOPMENT_SECRET
): string {
  return createHmac("sha256", secret).update(`${purpose}:${id}`).digest("base64url")
}

/** Cheap shape check before any database lookup (rejects junk and oversized input early). */
export function isWellFormedToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_PATTERN.test(value)
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

/** HMAC-SHA256 as lowercase hex. */
export function hmacSha256Hex(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex")
}

/** Constant-time comparison of two hex/ASCII strings (false for different lengths). */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
