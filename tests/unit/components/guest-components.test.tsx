import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { BlessingsWall } from "@/components/wedding/blessings-wall"
import { GuestItemActions } from "@/components/wedding/guest-item-actions"
import type { PublicWishlistItem } from "@/features/weddings/public-view"

const push = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }))

const startContributionAction = vi.fn()
const verifyCheckoutAction = vi.fn()
const resumeCheckoutAction = vi.fn()
vi.mock("@/features/contributions/actions", () => ({
  startContributionAction: (...args: unknown[]) => startContributionAction(...args),
  verifyCheckoutAction: (...args: unknown[]) => verifyCheckoutAction(...args),
  resumeCheckoutAction: (...args: unknown[]) => resumeCheckoutAction(...args),
}))

const openRazorpayCheckout = vi.fn(async () => undefined)
vi.mock("@/components/contribution/razorpay-checkout", () => ({
  openRazorpayCheckout: (...args: unknown[]) => openRazorpayCheckout(...(args as [])),
}))

const { ContributionFlow } = await import("@/components/contribution/contribution-flow")

const props = {
  item: { id: "item-1", title: "Singapore Honeymoon", itemType: "cash" as const },
  wedding: {
    id: "w1",
    names: "Rahul & Priya",
    allowAnonymous: true,
    showGuestMessages: true,
    showContributorNames: true,
  },
  limits: { min: 10_100, max: 1_000_000 },
  suggestedAmounts: [10_100, 50_100, 100_100, 2_000_100],
  mode: "test" as const,
  feeBps: 0,
}

beforeEach(() => vi.clearAllMocks())

async function fillToReview(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "₹501" }))
  await user.click(screen.getByRole("button", { name: /continue/i }))
  await user.type(screen.getByLabelText(/your name/i), "Ananya Iyer")
  await user.type(screen.getByLabelText(/email address/i), "ananya@example.com")
  await user.type(screen.getByLabelText(/personal message/i), "Eat all the laksa!")
  await user.click(screen.getByRole("button", { name: /continue/i }))
}

describe("ContributionFlow", () => {
  it("offers only suggested amounts within the limits and validates custom amounts", async () => {
    const user = userEvent.setup()
    render(<ContributionFlow {...props} />)
    expect(screen.getByText("Test mode")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "₹20,001" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /continue/i }))
    expect(await screen.findByText(/please enter an amount/i)).toBeInTheDocument()

    await user.type(screen.getByLabelText(/choose your own amount/i), "20000")
    await user.click(screen.getByRole("button", { name: /continue/i }))
    expect(await screen.findByText("The maximum is ₹10,000")).toBeInTheDocument()
  })

  it("explains who sees the guest's name and message", async () => {
    const user = userEvent.setup()
    render(<ContributionFlow {...props} />)
    await user.click(screen.getByRole("button", { name: "₹1,001" }))
    await user.click(screen.getByRole("button", { name: /continue/i }))
    expect(screen.getByText(/also appears on their wedding page/i)).toBeInTheDocument()
    expect(screen.getByRole("switch", { name: /keep my name private/i })).toBeInTheDocument()
  })

  it("hides the anonymity option when the couple turned it off", async () => {
    const user = userEvent.setup()
    render(<ContributionFlow {...props} wedding={{ ...props.wedding, allowAnonymous: false }} />)
    await user.click(screen.getByRole("button", { name: "₹1,001" }))
    await user.click(screen.getByRole("button", { name: /continue/i }))
    expect(screen.queryByRole("switch", { name: /keep my name private/i })).not.toBeInTheDocument()
  })

  it("reviews the gift, sends raw values to the server and opens Razorpay with the server's order", async () => {
    const user = userEvent.setup()
    startContributionAction.mockResolvedValue({
      ok: true,
      data: {
        contributionId: "c1",
        token: "t".repeat(43),
        amount: 50_100,
        isTest: true,
        checkout: {
          kind: "razorpay",
          keyId: "rzp_test_x",
          orderId: "order_1",
          amount: 50_100,
          currency: "INR",
          description: "Singapore Honeymoon",
          prefill: { name: "Ananya Iyer", email: "ananya@example.com" },
        },
      },
    })
    render(<ContributionFlow {...props} />)
    await fillToReview(user)

    const review = screen.getByRole("region", { name: /review your gift/i })
    expect(within(review).getByText("Rahul & Priya")).toBeInTheDocument()
    expect(within(review).getByText("None added by EverAfter")).toBeInTheDocument()
    expect(within(review).getAllByText("₹501")).toHaveLength(2)
    expect(within(review).getByText("“Eat all the laksa!”")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: /pay ₹501 securely/i }))
    expect(startContributionAction).toHaveBeenCalledWith(
      expect.objectContaining({
        itemId: "item-1",
        amount: "501",
        guestName: "Ananya Iyer",
        isAnonymous: false,
        website: "",
      })
    )
    expect(openRazorpayCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        keyId: "rzp_test_x",
        orderId: "order_1",
        amount: 50_100,
        contributionId: "c1",
      })
    )
  })

  it("shows the guest convenience fee up front and charges gift + fee", async () => {
    const user = userEvent.setup()
    startContributionAction.mockResolvedValue({ ok: false, error: { code: "X", message: "stop" } })
    render(<ContributionFlow {...props} feeBps={250} />)

    // ₹501 at 2.5% = ₹12.53 → rounded up to ₹13; total ₹514 — shown before the guest goes on.
    await user.click(screen.getByRole("button", { name: "₹501" }))
    expect(screen.getByTestId("fee-note")).toHaveTextContent(
      "A 2.5% convenience fee is added at checkout — you'll pay ₹514 (₹501 + ₹13 fee)"
    )
    expect(screen.getByTestId("fee-note")).toHaveTextContent("Rahul & Priya receive your full gift")
    await user.click(screen.getByRole("button", { name: /continue/i }))
    await user.type(screen.getByLabelText(/your name/i), "Ananya Iyer")
    await user.type(screen.getByLabelText(/email address/i), "ananya@example.com")
    await user.click(screen.getByRole("button", { name: /continue/i }))

    const review = screen.getByRole("region", { name: /review your gift/i })
    expect(within(review).getByText("Convenience fee (2.5%)")).toBeInTheDocument()
    expect(within(review).getByText("₹13")).toBeInTheDocument()
    expect(within(review).getByText("₹514")).toBeInTheDocument()
    expect(within(review).queryByText("None added by EverAfter")).not.toBeInTheDocument()
    // The browser sends only the gift; the server works out the fee itself.
    await user.click(screen.getByRole("button", { name: /pay ₹514 securely/i }))
    expect(startContributionAction).toHaveBeenCalledWith(expect.objectContaining({ amount: "501" }))
    expect(startContributionAction.mock.calls[0][0]).not.toHaveProperty("fee")
  })

  it("sends simulated checkouts to the simulator", async () => {
    const user = userEvent.setup()
    startContributionAction.mockResolvedValue({
      ok: true,
      data: {
        contributionId: "c1",
        token: "t".repeat(43),
        amount: 50_100,
        isTest: true,
        checkout: { kind: "simulated", url: "/checkout/simulate?contribution=c1&token=t" },
      },
    })
    render(<ContributionFlow {...props} mode="simulated" />)
    await fillToReview(user)
    await user.click(screen.getByRole("button", { name: /pay ₹501 securely/i }))
    expect(push).toHaveBeenCalledWith("/checkout/simulate?contribution=c1&token=t")
    expect(openRazorpayCheckout).not.toHaveBeenCalled()
  })

  it("returns to the amount step when the server says it would overfund", async () => {
    const user = userEvent.setup()
    startContributionAction.mockResolvedValue({
      ok: false,
      error: {
        code: "CONFLICT",
        message: "That's more than this dream still needs.",
        fields: { amount: ["You can contribute up to ₹300 towards this dream right now."] },
      },
    })
    render(<ContributionFlow {...props} />)
    await fillToReview(user)
    await user.click(screen.getByRole("button", { name: /pay ₹501 securely/i }))
    expect(
      await screen.findAllByText("You can contribute up to ₹300 towards this dream right now.")
    ).not.toHaveLength(0)
    expect(screen.getByLabelText(/choose your own amount/i)).toBeInTheDocument()
  })
})

const dream: PublicWishlistItem = {
  id: "i1",
  itemType: "cash",
  title: "Singapore Honeymoon",
  description: null,
  categoryName: null,
  imageUrl: null,
  targetAmount: 15_000_000,
  productPrice: null,
  externalUrl: null,
  suggestedAmounts: [],
  allowContributions: true,
  allowOverfunding: false,
  allowReservation: false,
  status: "active",
  raisedAmount: null,
  fundedPercent: 20,
  contributorCount: null,
  availability: null,
}

describe("GuestItemActions", () => {
  it("links to the contribution page with an accessible name", () => {
    render(<GuestItemActions item={dream} paymentsOpen />)
    expect(screen.getByRole("link", { name: "Contribute: Singapore Honeymoon" })).toHaveAttribute(
      "href",
      "/contribute/i1"
    )
  })

  it("never shows a button that can't work", () => {
    render(<GuestItemActions item={dream} paymentsOpen={false} />)
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText("Contributions open soon")).toBeInTheDocument()
  })

  it("offers reservation for available gifts", () => {
    render(
      <GuestItemActions
        item={{
          ...dream,
          itemType: "physical",
          allowReservation: true,
          allowContributions: false,
          availability: "available",
          fundedPercent: null,
        }}
        paymentsOpen
      />
    )
    expect(screen.getByRole("link", { name: /reserve this gift/i })).toHaveAttribute(
      "href",
      "/reserve/i1"
    )
  })
})

describe("BlessingsWall", () => {
  it("shows only what the couple made public", () => {
    render(
      <BlessingsWall
        blessings={[
          {
            id: "b1",
            itemId: "i1",
            itemTitle: "Honeymoon",
            displayName: "Ananya",
            message: "Have fun!",
            amount: 500_100,
            givenAt: "2026-12-01T10:00:00Z",
          },
          {
            id: "b2",
            itemId: "i1",
            itemTitle: "Honeymoon",
            displayName: null,
            message: "With love",
            amount: null,
            givenAt: "2026-12-02T10:00:00Z",
          },
        ]}
      />
    )
    expect(screen.getByRole("heading", { name: "Blessings from loved ones" })).toBeInTheDocument()
    expect(screen.getByText("Ananya")).toBeInTheDocument()
    expect(screen.getByText("₹5,001")).toBeInTheDocument()
    expect(screen.getByText("A loved one")).toBeInTheDocument()
    expect(screen.getAllByText(/₹/)).toHaveLength(1)
  })

  it("renders nothing when there is nothing to show", () => {
    const { container } = render(<BlessingsWall blessings={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
