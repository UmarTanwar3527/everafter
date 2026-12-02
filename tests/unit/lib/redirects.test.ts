import { describe, expect, it } from "vitest"

import { safeRedirectPath } from "@/lib/security/redirects"

describe("safeRedirectPath", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/dashboard/wishlist?tab=gifts#top", "/dashboard/wishlist?tab=gifts#top"],
    ["/w/rahul-priya", "/w/rahul-priya"],
  ])("keeps same-site path %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected)
  })

  it.each([
    "https://evil.example.com",
    "//evil.example.com",
    "/\\evil.example.com",
    "\\\\evil.example.com",
    "javascript:alert(1)",
    "/\t/evil.example.com",
    "/\n/evil.example.com",
    "dashboard",
    "",
    "   ",
    "/".padEnd(3000, "a"),
  ])("rejects unsafe value %j", (input) => {
    expect(safeRedirectPath(input)).toBe("/")
  })

  it("rejects non-strings and uses the provided fallback", () => {
    expect(safeRedirectPath(undefined, "/login")).toBe("/login")
    expect(safeRedirectPath(null)).toBe("/")
    expect(safeRedirectPath(["/dashboard"])).toBe("/")
  })

  it("normalises dot segments without leaving the site", () => {
    expect(safeRedirectPath("/a/../dashboard")).toBe("/dashboard")
    expect(safeRedirectPath("/../../etc/passwd")).toBe("/etc/passwd")
  })
})
