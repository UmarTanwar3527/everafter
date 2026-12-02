import { expect, test } from "@playwright/test"

const marketingPages = [
  "/",
  "/how-it-works",
  "/inspiration",
  "/about",
  "/faq",
  "/contact",
  "/privacy",
  "/terms",
]

test.describe("marketing site", () => {
  test("homepage presents the brief's hero and calls to action", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /Give them something they.ll remember forever\./
    )
    await expect(page.getByRole("link", { name: "Create Your Wedding Wishlist" })).toHaveAttribute(
      "href",
      "/register"
    )
    await expect(page.getByRole("link", { name: "See How It Works" })).toHaveAttribute(
      "href",
      "/how-it-works"
    )
    // Sample content must always be labelled as such.
    await expect(page.getByText("Sample content — not a real couple")).toBeVisible()
  })

  for (const path of marketingPages) {
    test(`${path} renders without errors or horizontal scroll`, async ({ page }) => {
      const errors: string[] = []
      page.on("pageerror", (error) => errors.push(error.message))
      page.on("console", (message) => message.type() === "error" && errors.push(message.text()))

      const response = await page.goto(path)
      expect(response?.status()).toBe(200)
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      )
      expect(overflow).toBeLessThanOrEqual(0)
      expect(errors).toEqual([])
    })
  }

  test("every internal link on marketing pages resolves", async ({ page, request }) => {
    const hrefs = new Set<string>()
    for (const path of marketingPages) {
      await page.goto(path)
      for (const href of await page
        .locator("a[href^='/']")
        .evaluateAll((links) => links.map((l) => l.getAttribute("href")!))) {
        hrefs.add(href.split("#")[0] || "/")
      }
    }
    for (const href of hrefs) {
      const response = await request.get(href)
      expect(response.status(), href).toBe(200)
    }
  })

  test("unknown pages show the branded 404", async ({ page }) => {
    const response = await page.goto("/no-such-page")
    expect(response?.status()).toBe(404)
    await expect(page.getByRole("heading", { name: "We couldn't find that page" })).toBeVisible()
  })

  test("FAQ answers expand", async ({ page }) => {
    await page.goto("/faq")
    const question = page.getByRole("button", { name: "Do I need an account to give a gift?" })
    await question.click()
    await expect(question).toHaveAttribute("aria-expanded", "true")
    await expect(page.getByText("No. Open the couple's link")).toBeVisible()
  })
})

test.describe("mobile navigation", () => {
  test.skip(({ isMobile }) => !isMobile, "mobile only")

  test("menu opens, navigates and closes", async ({ page }) => {
    await page.goto("/")
    await page.getByRole("button", { name: "Open menu" }).click()
    const menu = page.getByRole("dialog")
    await expect(menu).toBeVisible()
    await menu.getByRole("link", { name: "About Us" }).click()
    await expect(page).toHaveURL(/\/about$/)
    await expect(page.getByRole("dialog")).toBeHidden()
  })
})

test.describe("auth pages", () => {
  test("register validates input before contacting the server", async ({ page }) => {
    await page.goto("/register")
    await page.getByRole("button", { name: "Create account" }).click()
    await expect(page.getByText("Please enter your full name")).toBeVisible()
    await expect(page.getByLabel("Full name")).toHaveAttribute("aria-invalid", "true")
  })

  test("register reports honestly that accounts are not open until auth is connected", async ({
    page,
  }) => {
    await page.goto("/register")
    await page.getByLabel("Full name").fill("Priya Sharma")
    await page.getByLabel("Email").fill("priya@example.com")
    // Label text includes the aria-hidden required marker ("Password*"), so match the start only.
    await page.getByLabel(/^Password/).fill("wedding2027")
    await page.getByLabel("Confirm password").fill("wedding2027")
    await page.getByRole("button", { name: "Create account" }).click()
    // Filter out Next.js's own route announcer, which also has role="alert".
    const alert = page.getByRole("alert").filter({ hasText: "We couldn't create your account" })
    await expect(alert).toContainText("Accounts aren't open yet")
  })

  test("auth pages are excluded from search indexing", async ({ page }) => {
    await page.goto("/login")
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/)
  })
})
