import { beforeEach, describe, expect, it, vi } from "vitest"

import { createSupabaseAuthService, mapAuthError } from "@/features/auth/service"

const authError = (code: string) => ({
  code,
  status: 400,
  message: `raw provider message for ${code}`,
})

function mockAuth() {
  return {
    signUp: vi.fn().mockResolvedValue({ error: null }),
    signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
    resend: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  }
}

describe("Supabase auth service", () => {
  let auth: ReturnType<typeof mockAuth>
  let service: ReturnType<typeof createSupabaseAuthService>

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    auth = mockAuth()
    service = createSupabaseAuthService(async () => auth as never, "https://everafter.example")
  })

  it("signs up with the full name and a confirmation link on our own domain", async () => {
    const result = await service.register({
      fullName: "Priya",
      email: "p@example.com",
      password: "secret123",
    })
    expect(result.ok).toBe(true)
    expect(auth.signUp).toHaveBeenCalledWith({
      email: "p@example.com",
      password: "secret123",
      options: {
        data: { full_name: "Priya" },
        emailRedirectTo: "https://everafter.example/auth/confirm?next=%2Fdashboard",
      },
    })
  })

  it("returns to a given page after confirmation (e.g. a wedding invitation)", async () => {
    await service.register({
      fullName: "Meera",
      email: "m@example.com",
      password: "secret123",
      next: "/invite/abc",
    })
    expect(auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          emailRedirectTo: "https://everafter.example/auth/confirm?next=%2Finvite%2Fabc",
        }),
      })
    )
  })

  it("reports whether the new account is signed in straight away", async () => {
    const details = { fullName: "P", email: "p@example.com", password: "secret123" }
    // Email confirmation on: no session yet.
    auth.signUp.mockResolvedValue({ data: { user: { id: "u1" }, session: null }, error: null })
    expect(await service.register(details)).toEqual({
      ok: true,
      data: { signedIn: false, userId: null },
    })
    // Email confirmation off: Supabase returns a session and the user can start immediately.
    auth.signUp.mockResolvedValue({
      data: { user: { id: "u1" }, session: { access_token: "t" } },
      error: null,
    })
    expect(await service.register(details)).toEqual({
      ok: true,
      data: { signedIn: true, userId: "u1" },
    })
  })

  it("treats an already-registered email as success (no account enumeration)", async () => {
    auth.signUp.mockResolvedValue({ error: authError("user_already_exists") })
    expect(
      (await service.register({ fullName: "P", email: "p@example.com", password: "secret123" })).ok
    ).toBe(true)
  })

  it("maps a weak password to a field error", async () => {
    auth.signUp.mockResolvedValue({ error: authError("weak_password") })
    const result = await service.register({
      fullName: "P",
      email: "p@example.com",
      password: "password1",
    })
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", fields: { password: [expect.any(String)] } },
    })
  })

  it("uses one generic message for wrong email or password", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: authError("invalid_credentials") })
    const result = await service.signIn({ email: "p@example.com", password: "nope" })
    expect(result).toEqual({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Email or password is incorrect." },
    })
  })

  it("asks unconfirmed users to verify their email", async () => {
    auth.signInWithPassword.mockResolvedValue({ error: authError("email_not_confirmed") })
    const result = await service.signIn({ email: "p@example.com", password: "secret123" })
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } })
  })

  it("never reveals whether a reset email belongs to an account", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: authError("user_not_found") })
    expect((await service.requestPasswordReset({ email: "nobody@example.com" })).ok).toBe(true)
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("nobody@example.com", {
      redirectTo: "https://everafter.example/auth/confirm?next=/reset-password",
    })
  })

  it("does surface rate limiting on reset and resend", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: authError("over_email_send_rate_limit") })
    auth.resend.mockResolvedValue({ error: authError("over_request_rate_limit") })
    expect(await service.requestPasswordReset({ email: "p@example.com" })).toMatchObject({
      error: { code: "RATE_LIMITED" },
    })
    expect(await service.resendVerification({ email: "p@example.com" })).toMatchObject({
      error: { code: "RATE_LIMITED" },
    })
  })

  it("explains an expired recovery link when updating the password", async () => {
    auth.updateUser.mockResolvedValue({ error: authError("session_not_found") })
    expect(await service.updatePassword({ password: "newpass123" })).toMatchObject({
      ok: false,
      error: { code: "UNAUTHENTICATED", message: expect.stringMatching(/expired/) },
    })
  })
})

describe("mapAuthError", () => {
  it("never echoes raw provider messages and logs only the error code", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined)
    const result = mapAuthError(authError("something_unexpected"), "signIn")
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL_ERROR" } })
    expect(JSON.stringify(result)).not.toContain("raw provider message")
    expect(JSON.stringify(log.mock.calls)).not.toContain("raw provider message")
  })
})
