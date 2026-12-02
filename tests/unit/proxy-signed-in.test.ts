// @vitest-environment node
import { NextRequest, NextResponse } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Proxy behaviour with Supabase configured; the session check itself is mocked.
vi.mock("@/config/public-env", () => ({
  publicEnv: { supabase: { url: "https://project.supabase.co", publishableKey: "pk" } },
}))

const updateSession = vi.fn()
vi.mock("@/lib/supabase/proxy", () => ({ updateSession }))

const { proxy } = await import("@/proxy")

const request = (path: string) => new NextRequest(`http://localhost:3000${path}`)

function sessionFor(userId: string | null) {
  const response = NextResponse.next()
  response.cookies.set("sb-session", "refreshed")
  updateSession.mockResolvedValue({ response, userId })
}

describe("proxy with Supabase configured", () => {
  beforeEach(() => updateSession.mockReset())

  it("sends signed-out visitors of onboarding to sign in and back again", async () => {
    sessionFor(null)
    const response = await proxy(request("/onboarding/details"))
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fonboarding%2Fdetails"
    )
  })

  it("sends signed-in couples from the sign-in page to their dashboard, keeping refreshed cookies", async () => {
    sessionFor("user-1")
    const response = await proxy(request("/login"))
    expect(response.headers.get("location")).toBe("http://localhost:3000/dashboard")
    expect(response.cookies.get("sb-session")?.value).toBe("refreshed")
  })

  it.each(["/login?next=%2Fdashboard", "/login?error=account_suspended", "/register?next=%2F"])(
    "renders %s instead of bouncing (prevents redirect loops)",
    async (path) => {
      sessionFor("user-1")
      const response = await proxy(request(path))
      expect(response.headers.get("location")).toBeNull()
    }
  )

  it("does not redirect signed-in users away from password reset", async () => {
    sessionFor("user-1")
    const response = await proxy(request("/reset-password"))
    expect(response.headers.get("location")).toBeNull()
  })
})
