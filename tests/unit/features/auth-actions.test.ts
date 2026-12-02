import { beforeEach, describe, expect, it, vi } from "vitest"

const signIn = vi.fn()
vi.mock("@/features/auth/service", () => ({ getAuthService: () => ({ signIn }) }))

const { loginAction } = await import("@/features/auth/actions")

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
