import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { WeddingPageView } from "@/components/wedding/wedding-page-view"
import type { PublicWeddingView, PublicWishlistItem } from "@/features/weddings/public-view"

const dream: PublicWishlistItem = {
  id: "i1",
  itemType: "cash",
  title: "Singapore Honeymoon",
  description: "Hawker-centre dinners.",
  categoryName: "Honeymoon & Travel",
  imageUrl: null,
  targetAmount: 15_000_000,
  productPrice: null,
  externalUrl: null,
  suggestedAmounts: [],
  allowContributions: true,
  allowOverfunding: false,
  allowReservation: false,
  status: "active",
  raisedAmount: 2_310_300,
  fundedPercent: 15,
  contributorCount: 4,
  availability: null,
}

const gift: PublicWishlistItem = {
  ...dream,
  id: "i2",
  itemType: "physical",
  title: "Coffee Machine",
  categoryName: null,
  targetAmount: null,
  productPrice: 1_899_900,
  raisedAmount: null,
  fundedPercent: null,
  contributorCount: null,
  availability: "reserved",
}

function view(
  overrides: Partial<PublicWeddingView["wedding"]> = {},
  items = [dream, gift]
): PublicWeddingView {
  return {
    wedding: {
      id: "w1",
      slug: "rahul-priya",
      title: null,
      partnerOneName: "Rahul",
      partnerTwoName: "Priya",
      coverImage: null,
      profileImage: null,
      story: "We met at a Diwali party.",
      welcomeMessage: "Your blessings mean everything.",
      weddingDate: "2027-02-20",
      venue: "Rambagh Gardens",
      city: "Jaipur",
      showContributorNames: true,
      showContributionAmounts: true,
      showGuestMessages: false,
      allowAnonymous: true,
      allowSearchIndexing: false,
      minContribution: 10_100,
      maxContribution: 50_000_000,
      ...overrides,
    },
    items,
  }
}

describe("WeddingPageView", () => {
  it("renders the couple, details, story, wishlist and closing message", () => {
    render(<WeddingPageView view={view()} />)
    expect(screen.getByRole("heading", { level: 1, name: "Rahul & Priya" })).toBeInTheDocument()
    expect(screen.getAllByText("20 February 2027").length).toBeGreaterThan(0)
    expect(screen.getByText("Rambagh Gardens, Jaipur")).toBeInTheDocument()
    expect(screen.getByText("We met at a Diwali party.")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Singapore Honeymoon" })).toBeInTheDocument()
    expect(screen.getByText("Reserved by a guest")).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { name: "Your love and blessings mean the world to us." })
    ).toBeInTheDocument()
  })

  it("shows rupee totals only when amounts are public", () => {
    const { unmount } = render(<WeddingPageView view={view()} />)
    expect(screen.getByText("₹23,103")).toBeInTheDocument()
    unmount()

    // The database withholds raised_amount when the couple keeps amounts private.
    render(
      <WeddingPageView
        view={view({ showContributionAmounts: false }, [
          { ...dream, raisedAmount: null, contributorCount: null },
        ])}
      />
    )
    expect(screen.queryByText("₹23,103")).not.toBeInTheDocument()
    expect(screen.queryByText(/to go/)).not.toBeInTheDocument()
    expect(screen.getByText("15%")).toBeInTheDocument()
    expect(screen.getByRole("progressbar", { name: "Funding progress" })).toHaveAttribute(
      "aria-valuenow",
      "15"
    )
  })

  it("omits details the couple has hidden", () => {
    render(
      <WeddingPageView view={view({ weddingDate: null, venue: null, city: null, story: null })} />
    )
    expect(screen.queryByRole("heading", { name: "Celebrate with us" })).not.toBeInTheDocument()
    expect(screen.queryByText("Our story")).not.toBeInTheDocument()
  })

  it("uses the custom title and handles an empty wishlist gracefully", () => {
    render(<WeddingPageView view={view({ title: "The Sharma–Verma Wedding" }, [])} />)
    expect(
      screen.getByRole("heading", { level: 1, name: "The Sharma–Verma Wedding" })
    ).toBeInTheDocument()
    const wishlist = screen.getByRole("region", { name: "Dreams you can be part of" })
    expect(within(wishlist).getByText(/still being prepared/)).toBeInTheDocument()
  })
})
