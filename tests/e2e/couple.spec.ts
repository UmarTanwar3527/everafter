import { expect, test } from "@playwright/test"

// Phase 3 routing checks that run without a Supabase project. Authenticated dashboard and onboarding
// flows need a live project (see docs/DEVELOPMENT_PROGRESS.md); their logic is covered by unit and
// database tests until one is connected.

const protectedRoutes = [
  "/dashboard",
  "/dashboard/wedding",
  "/dashboard/wedding/preview",
  "/dashboard/wishlist",
  "/dashboard/wishlist/new?type=physical",
  "/dashboard/wishlist/c0000000-0000-4000-8000-000000000001/edit",
  "/dashboard/contributions",
  "/dashboard/gifts",
  "/dashboard/settings",
  "/dashboard/settings/privacy",
  "/dashboard/notifications",
  "/dashboard/people",
  "/dashboard/contributions?page=2",
  "/onboarding",
  "/onboarding/couple",
  "/onboarding/details",
  "/onboarding/customise",
  "/onboarding/first-item",
  "/onboarding/preview",
  "/onboarding/publish",
]

test.describe("couple area without a session", () => {
  for (const path of protectedRoutes) {
    test(`${path} redirects to sign in without rendering private content`, async ({ page }) => {
      const response = await page.goto(path)
      await expect(page).toHaveURL(/\/login$/)
      expect(response?.ok()).toBe(true)
      await expect(page.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible()
    })
  }
})

test.describe("public wedding pages", () => {
  test("an unknown or unpublished wedding shows the not-found page and is not indexed", async ({
    page,
  }) => {
    await page.goto("/w/rahul-priya-demo")
    await expect(
      page.getByRole("heading", { level: 1, name: "We couldn't find that page" })
    ).toBeVisible()
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/)
  })

  test("malformed addresses are treated as not found", async ({ page }) => {
    await page.goto("/w/NOT%20A%20SLUG")
    await expect(
      page.getByRole("heading", { level: 1, name: "We couldn't find that page" })
    ).toBeVisible()
  })
})

test.describe("wedding page invitations", () => {
  test("an invitation link explains that invitations open once sign-in is connected", async ({
    page,
  }) => {
    const response = await page.goto(`/invite/${"a".repeat(43)}`)
    expect(response?.ok()).toBe(true)
    await expect(
      page.getByRole("heading", { level: 1, name: "Invitations open soon" })
    ).toBeVisible()
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/)
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer")
  })
})

test.describe("sign-in options", () => {
  test("Google sign-in stays hidden until it is configured", async ({ page }) => {
    await page.goto("/login")
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()
    await expect(page.getByRole("button", { name: /continue with google/i })).toHaveCount(0)
    await page.goto("/register")
    await expect(page.getByRole("button", { name: /continue with google/i })).toHaveCount(0)
  })

  test("explains a suspended account", async ({ page }) => {
    await page.goto("/login?error=account_suspended")
    await expect(
      page.getByRole("alert").filter({ hasText: "This account is suspended" })
    ).toBeVisible()
  })
})
