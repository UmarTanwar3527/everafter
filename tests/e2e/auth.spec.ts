import { expect, test } from "@playwright/test"

// These run without Supabase configured: they verify routing, protection and honest messaging.
// Flows that need a live Supabase project (sign-up email, sign-in) are covered by unit tests with
// a mocked auth client until a project is connected.

test.describe("auth routing without a configured auth service", () => {
  test("protected areas redirect to sign in instead of rendering", async ({ page }) => {
    await page.goto("/dashboard")
    await expect(page).toHaveURL(/\/login$/)
    await page.goto("/admin/payments")
    await expect(page).toHaveURL(/\/login$/)
  })

  test("emailed auth links fail safely with an explanation", async ({ page }) => {
    await page.goto("/auth/confirm?token_hash=abc&type=signup&next=https://evil.example.com")
    await expect(page).toHaveURL(/\/login\?error=auth_unavailable$/)
    await expect(
      page.getByRole("alert").filter({ hasText: "Sign-in isn't available yet" })
    ).toBeVisible()
  })

  test("explains an expired or reused link", async ({ page }) => {
    await page.goto("/login?error=link_invalid")
    await expect(
      page.getByRole("alert").filter({ hasText: "expired or was already used" })
    ).toBeVisible()
  })

  test("verify-email and reset-password pages render their forms", async ({ page }) => {
    await page.goto("/verify-email")
    await expect(page.getByRole("heading", { level: 1, name: "Check your inbox" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Resend verification email" })).toBeVisible()

    await page.goto("/reset-password")
    await expect(
      page.getByRole("heading", { level: 1, name: "Choose a new password" })
    ).toBeVisible()
    await page.getByRole("button", { name: "Save new password" }).click()
    await expect(page.getByText("Use at least 8 characters")).toBeVisible()
  })
})
