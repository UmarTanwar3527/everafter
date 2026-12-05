import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

const pages = [
  "/",
  "/how-it-works",
  "/inspiration",
  "/about",
  "/faq",
  "/contact",
  "/privacy",
  "/terms",
  "/login",
  "/register",
  "/forgot-password",
  "/verify-email",
  "/reset-password",
  // Public wedding page route (renders the not-found state without a Supabase project).
  "/w/rahul-priya-demo",
  "/contribute/c0000000-0000-4000-8000-000000000001",
  "/checkout/success",
  // Wedding page invitation (explains that invitations open once sign-in is connected).
  `/invite/${"a".repeat(43)}`,
]

for (const path of pages) {
  test(`${path} has no WCAG 2.1 A/AA violations`, async ({ page }) => {
    await page.goto(path)
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
    const summary = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      targets: v.nodes
        .slice(0, 5)
        .map((n) => `${n.target.join(" ")} :: ${n.failureSummary?.split("\n")[1]?.trim() ?? ""}`),
    }))
    expect(summary).toEqual([])
  })
}
