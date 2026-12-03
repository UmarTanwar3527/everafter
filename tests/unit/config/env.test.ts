import { describe, expect, it } from "vitest"

import { EnvValidationError, getIntegrationStatus, parseServerEnv } from "@/config/env"

const base = { NODE_ENV: "development" } as const

describe("parseServerEnv", () => {
  it("accepts an empty environment with safe defaults", () => {
    const env = parseServerEnv({ ...base })
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000")
    expect(env.PAYMENTS_ENABLED).toBe(false)
    expect(env.PAYMENT_PROVIDER).toBe("razorpay")
    expect(getIntegrationStatus(env)).toMatchObject({
      supabase: false,
      email: false,
      payments: "disabled",
    })
  })

  it("treats empty strings from .env files as unset", () => {
    const env = parseServerEnv({ ...base, NEXT_PUBLIC_SUPABASE_URL: "", PAYMENTS_ENABLED: "" })
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined()
    expect(env.PAYMENTS_ENABLED).toBe(false)
  })

  it("accepts legacy Supabase key names as fallbacks", () => {
    const env = parseServerEnv({
      ...base,
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "legacy-anon",
      SUPABASE_SERVICE_ROLE_KEY: "legacy-service",
    })
    expect(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).toBe("legacy-anon")
    expect(env.SUPABASE_SECRET_KEY).toBe("legacy-service")
    expect(getIntegrationStatus(env)).toMatchObject({ supabase: true, supabaseAdmin: true })
  })

  it("rejects a half-configured Supabase project", () => {
    expect(() =>
      parseServerEnv({ ...base, NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co" })
    ).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/)
  })

  it("rejects enabled payments without Razorpay secrets", () => {
    try {
      parseServerEnv({ ...base, PAYMENTS_ENABLED: "true", RAZORPAY_KEY_ID: "rzp_test_abc" })
      expect.unreachable()
    } catch (error) {
      expect(error).toBeInstanceOf(EnvValidationError)
      const issues = (error as EnvValidationError).issues.join("\n")
      expect(issues).toMatch(/RAZORPAY_KEY_SECRET/)
      expect(issues).toMatch(/RAZORPAY_WEBHOOK_SECRET/)
    }
  })

  it("refuses to combine enabled payments with the simulated test adapter", () => {
    expect(() =>
      parseServerEnv({ ...base, PAYMENTS_ENABLED: "true", PAYMENT_PROVIDER: "test" })
    ).toThrow(/test adapter/)
  })

  it("refuses live Razorpay keys without explicit approval", () => {
    const live = {
      ...base,
      PAYMENTS_ENABLED: "true",
      RAZORPAY_KEY_ID: "rzp_live_abc",
      RAZORPAY_KEY_SECRET: "secret",
      RAZORPAY_WEBHOOK_SECRET: "whsec",
    }
    expect(() => parseServerEnv(live)).toThrow(/PAYMENTS_LIVE_APPROVED/)
    expect(
      getIntegrationStatus(parseServerEnv({ ...live, PAYMENTS_LIVE_APPROVED: "true" })).payments
    ).toBe("razorpay-live")
  })

  it("reports Razorpay test mode and the simulated adapter distinctly", () => {
    const razorpayTest = parseServerEnv({
      ...base,
      PAYMENTS_ENABLED: "true",
      RAZORPAY_KEY_ID: "rzp_test_abc",
      RAZORPAY_KEY_SECRET: "secret",
      RAZORPAY_WEBHOOK_SECRET: "whsec",
    })
    expect(getIntegrationStatus(razorpayTest).payments).toBe("razorpay-test")

    const simulated = parseServerEnv({ ...base, PAYMENT_PROVIDER: "test" })
    expect(getIntegrationStatus(simulated).payments).toBe("simulated")

    const simulatedInProduction = parseServerEnv({
      NODE_ENV: "production",
      PAYMENT_PROVIDER: "test",
    })
    expect(getIntegrationStatus(simulatedInProduction).payments).toBe("disabled")
  })

  it("rejects malformed flags and URLs", () => {
    expect(() => parseServerEnv({ ...base, PAYMENTS_ENABLED: "yes" })).toThrow(/PAYMENTS_ENABLED/)
    expect(() =>
      parseServerEnv({ ...base, NEXT_PUBLIC_INSTAGRAM_URL: "http://instagram.com/x" })
    ).toThrow(/https/)
  })
})

describe("guest link and scheduler secrets", () => {
  const supabase = {
    NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "pk",
    SUPABASE_SECRET_KEY: "sk",
  }

  it("requires APP_SECRET in production once the server can serve guests", () => {
    expect(() => parseServerEnv({ NODE_ENV: "production", ...supabase })).toThrow(
      /APP_SECRET is required/
    )
    expect(() =>
      parseServerEnv({ NODE_ENV: "production", ...supabase, APP_SECRET: "x".repeat(48) })
    ).not.toThrow()
    // Without the secret key the server can't act for guests, so no secret is needed yet.
    expect(() => parseServerEnv({ NODE_ENV: "production" })).not.toThrow()
    expect(() => parseServerEnv({ NODE_ENV: "development", ...supabase })).not.toThrow()
  })

  it("rejects short secrets", () => {
    expect(() => parseServerEnv({ APP_SECRET: "too-short" })).toThrow(/at least 32/)
    expect(() => parseServerEnv({ CRON_SECRET: "short" })).toThrow(/at least 16/)
  })
})

describe("guest convenience fee setting", () => {
  it("defaults to 2.5% and accepts 0–10", () => {
    expect(parseServerEnv({}).GUEST_FEE_PERCENT).toBe(2.5)
    expect(parseServerEnv({ GUEST_FEE_PERCENT: "" }).GUEST_FEE_PERCENT).toBe(2.5)
    expect(parseServerEnv({ GUEST_FEE_PERCENT: "3" }).GUEST_FEE_PERCENT).toBe(3)
    expect(parseServerEnv({ GUEST_FEE_PERCENT: "0" }).GUEST_FEE_PERCENT).toBe(0)
  })

  it("rejects values that aren't a sensible percentage", () => {
    expect(() => parseServerEnv({ GUEST_FEE_PERCENT: "abc" })).toThrow(/GUEST_FEE_PERCENT/)
    expect(() => parseServerEnv({ GUEST_FEE_PERCENT: "-1" })).toThrow(/negative/)
    expect(() => parseServerEnv({ GUEST_FEE_PERCENT: "25" })).toThrow(/at most 10/)
  })
})
