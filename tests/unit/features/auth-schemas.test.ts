import { describe, expect, it } from "vitest"

import { forgotPasswordSchema, loginSchema, registerSchema } from "@/features/auth/schemas"

const valid = {
  fullName: "Priya Sharma",
  email: "  Priya@Example.com ",
  password: "wedding2027",
  confirmPassword: "wedding2027",
}

const messagesFor = (
  result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } },
  field: string
) =>
  result.error?.issues
    .filter((issue) => issue.path.join(".") === field)
    .map((issue) => issue.message) ?? []

describe("registerSchema", () => {
  it("accepts a valid registration and normalises the email", () => {
    const result = registerSchema.safeParse(valid)
    expect(result.success).toBe(true)
    expect(result.data?.email).toBe("priya@example.com")
  })

  it("rejects mismatched passwords on the confirm field", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "different1" })
    expect(messagesFor(result, "confirmPassword")).toContain("Passwords do not match")
  })

  it("enforces password length and composition", () => {
    expect(
      messagesFor(
        registerSchema.safeParse({ ...valid, password: "short1", confirmPassword: "short1" }),
        "password"
      )
    ).toContain("Use at least 8 characters")
    expect(
      messagesFor(
        registerSchema.safeParse({
          ...valid,
          password: "onlyletters",
          confirmPassword: "onlyletters",
        }),
        "password"
      )
    ).toContain("Include at least one number")
    expect(
      messagesFor(
        registerSchema.safeParse({ ...valid, password: "12345678", confirmPassword: "12345678" }),
        "password"
      )
    ).toContain("Include at least one letter")
    const long = "a1".repeat(40)
    expect(
      messagesFor(
        registerSchema.safeParse({ ...valid, password: long, confirmPassword: long }),
        "password"
      )
    ).toContain("Use at most 72 characters")
  })

  it("rejects invalid emails and blank names", () => {
    const result = registerSchema.safeParse({ ...valid, email: "not-an-email", fullName: " " })
    expect(messagesFor(result, "email")).toContain("Please enter a valid email address")
    expect(messagesFor(result, "fullName")).toContain("Please enter your full name")
  })
})

describe("loginSchema and forgotPasswordSchema", () => {
  it("requires email and password to sign in", () => {
    const result = loginSchema.safeParse({ email: "", password: "" })
    expect(messagesFor(result, "email")).toContain("Please enter your email address")
    expect(messagesFor(result, "password")).toContain("Please enter your password")
  })

  it("does not apply new-password rules when signing in", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(true)
  })

  it("validates the reset email", () => {
    expect(forgotPasswordSchema.safeParse({ email: "a@b.co" }).success).toBe(true)
    expect(forgotPasswordSchema.safeParse({ email: "nope" }).success).toBe(false)
  })
})
