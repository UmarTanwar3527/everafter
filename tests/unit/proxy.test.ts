// @vitest-environment node
import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"

import { isProtectedPath } from "@/config/routes"
import { proxy } from "@/proxy"

describe("isProtectedPath", () => {
  it.each([
    "/dashboard",
    "/dashboard/wishlist",
    "/onboarding",
    "/onboarding/publish",
    "/admin",
    "/admin/payments",
  ])("protects %s", (path) => {
    expect(isProtectedPath(path)).toBe(true)
  })

  it.each(["/", "/dashboards", "/onboardings", "/administrator", "/w/rahul-priya", "/login"])(
    "does not protect %s",
    (path) => {
      expect(isProtectedPath(path)).toBe(false)
    }
  )
})

describe("proxy without Supabase configured", () => {
  it("keeps protected areas closed by redirecting to sign in", async () => {
    const response = await proxy(new NextRequest("http://localhost:3000/dashboard/settings"))
    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe("http://localhost:3000/login")
  })

  it("lets public pages through untouched", async () => {
    const response = await proxy(new NextRequest("http://localhost:3000/how-it-works"))
    expect(response.headers.get("location")).toBeNull()
    expect(response.headers.get("x-middleware-next")).toBe("1")
  })
})
