import { beforeEach, describe, expect, it, vi } from "vitest"

const signIn = vi.fn()
const register = vi.fn()
vi.mock("@/features/auth/service", () => ({ getAuthService: () => ({ signIn, register }) }))
const notifyWelcome = vi.fn()
vi.mock("@/features/notifications/service", () => ({ notifyWelcome }))
const trackServerEvent = vi.fn()
vi.mock("@/lib/analytics/server", () => ({
  trackServerEvent,
  analyticsUserId: (id: string) => `u_${id}`,
}))
vi.mock("@/lib/background", () => ({
  runAfterResponse: (_label: string, task: () => unknown) => task(),
}))

const { loginAction, registerAction } = await import("@/features/auth/actions")

describe("registerAction", () => {
  const details = {
    fullName: "Priya Sharma",
    email: "Priya@Example.com",
    password: "wedding2027",
    confirmPassword: "wedding2027",
  }
  beforeEach(() => {
    register.mockReset()
    notifyWelcome.mockReset()
    trackServerEvent.mockReset()
  })

  it("asks for email confirmation when the account isn't signed in yet", async () => {
    register.mockResolvedValue({ ok: true, data: { signedIn: false, userId: null } })
    expect(await registerAction(details)).toEqual({ ok: true, data: { redirectTo: null } })
    expect(register).toHaveBeenCalledWith({
      fullName: "Priya Sharma",
      email: "priya@example.com",
      password: "wedding2027",
      next: "/dashboard",
    })
    expect(notifyWelcome).not.toHaveBeenCalled()
  })

  it("continues to a safe `next` page, such as a wedding invitation", async () => {
    register.mockResolvedValue({ ok: true, data: { signedIn: true, userId: "user-1" } })
    expect(await registerAction(details, "/invite/abc")).toEqual({
      ok: true,
      data: { redirectTo: "/invite/abc" },
    })
    expect(register).toHaveBeenCalledWith(expect.objectContaining({ next: "/invite/abc" }))
  })

  it("ignores an unsafe `next` and uses the dashboard", async () => {
    register.mockResolvedValue({ ok: true, data: { signedIn: true, userId: "user-1" } })
    expect(await registerAction(details, "//evil.example")).toEqual({
      ok: true,
      data: { redirectTo: "/dashboard" },
    })
    expect(register).toHaveBeenCalledWith(expect.objectContaining({ next: "/dashboard" }))
  })

  it("sends a ready-to-use account straight to the dashboard with a welcome", async () => {
    register.mockResolvedValue({ ok: true, data: { signedIn: true, userId: "user-1" } })
    expect(await registerAction(details)).toEqual({ ok: true, data: { redirectTo: "/dashboard" } })
    expect(notifyWelcome).toHaveBeenCalledWith("user-1")
    expect(trackServerEvent).toHaveBeenCalledWith("signup_completed", "u_user-1")
  })

  it("passes failures through and never calls the service with invalid input", async () => {
    expect(await registerAction({ ...details, email: "nope" })).toMatchObject({ ok: false })
    expect(register).not.toHaveBeenCalled()
    register.mockResolvedValue({ ok: false, error: { code: "RATE_LIMITED", message: "Slow down" } })
    expect(await registerAction(details)).toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED" },
    })
  })
})

const credentials = { email: "Priya@Example.com", password: "secret123" }

describe("loginAction", () => {
  beforeEach(() => {
    signIn.mockReset()
    signIn.mockResolvedValue({ ok: true, data: undefined })
  })

  it("re-validates input on the server before calling the auth service", async () => {
    const result = await loginAction({ email: "not-an-email", password: "" })
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } })
    expect(signIn).not.toHaveBeenCalled()
  })

  it("normalises the email before signing in", async () => {
    await loginAction(credentials)
    expect(signIn).toHaveBeenCalledWith({ email: "priya@example.com", password: "secret123" })
  })

  it("continues to a safe same-site `next` path", async () => {
    expect(await loginAction(credentials, "/dashboard/wishlist")).toEqual({
      ok: true,
      data: { redirectTo: "/dashboard/wishlist" },
    })
  })

  it.each(["https://evil.example.com", "//evil.example.com", "/\\evil.example.com", 42])(
    "ignores an unsafe `next` value (%j) and goes to the dashboard",
    async (next) => {
      expect(await loginAction(credentials, next)).toEqual({
        ok: true,
        data: { redirectTo: "/dashboard" },
      })
    }
  )

  it("passes auth failures through unchanged", async () => {
    signIn.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Email or password is incorrect." },
    })
    expect(await loginAction(credentials, "/dashboard")).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED" },
    })
  })
})
