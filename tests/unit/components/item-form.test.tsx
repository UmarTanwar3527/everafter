import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const push = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }) }))

const saveWishlistItemAction = vi.fn()
vi.mock("@/features/wishlist/actions", () => ({
  saveWishlistItemAction: (...args: unknown[]) => saveWishlistItemAction(...args),
}))
vi.mock("@/features/media/actions", () => ({ uploadImageAction: vi.fn() }))

const { ItemForm } = await import("@/components/wishlist/item-form")
const { newItemDefaults } = await import("@/features/wishlist/form-defaults")

const categories = [
  {
    id: "0b8a2a43-7c2b-4c55-9d33-6f1f2a7a1b10",
    slug: "honeymoon-travel",
    name: "Honeymoon & Travel",
  },
]
const limits = { minContribution: 10_100, maxContribution: 50_000_000 }

function renderForm(type: "cash" | "physical" = "cash") {
  return render(
    <ItemForm
      defaultValues={newItemDefaults(type, limits)}
      categories={categories}
      successHref="/dashboard/wishlist"
      cancelHref="/dashboard/wishlist"
    />
  )
}

describe("ItemForm", () => {
  beforeEach(() => {
    push.mockReset()
    saveWishlistItemAction.mockReset()
  })

  it("starts as a cash dream with the default suggested amounts", () => {
    renderForm()
    expect(screen.getByRole("radio", { name: /a cash dream/i })).toBeChecked()
    expect(screen.getByLabelText(/target amount/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/where to buy it/i)).not.toBeInTheDocument()
    for (const amount of ["₹101", "₹501", "₹1,001", "₹2,001", "₹5,001"]) {
      expect(screen.getByText(amount)).toBeInTheDocument()
    }
  })

  it("switches to gift fields, which clearly say purchases happen at the retailer", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("radio", { name: /a physical gift/i }))

    expect(screen.getByLabelText(/price/i)).toBeInTheDocument()
    expect(screen.getByText(/not through EverAfter/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/target amount/i)).not.toBeInTheDocument()
    // Suggested amounts only matter once cash contributions are switched on for the gift.
    expect(screen.queryByText("Suggested amounts")).not.toBeInTheDocument()
    await user.click(screen.getByRole("switch", { name: /also accept cash contributions/i }))
    expect(screen.getByText("Suggested amounts")).toBeInTheDocument()
  })

  it("shows accessible errors and does not call the server when invalid", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.click(screen.getByRole("button", { name: /add to wishlist/i }))

    expect(await screen.findByText("Please give this a title")).toBeInTheDocument()
    expect(screen.getByText("Please enter a target amount")).toBeInTheDocument()
    expect(screen.getByLabelText(/^title/i)).toHaveAttribute("aria-invalid", "true")
    expect(saveWishlistItemAction).not.toHaveBeenCalled()
  })

  it("explains amounts in rupees as they are typed", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.type(screen.getByLabelText(/target amount/i), "150000")
    expect(screen.getByText("That’s ₹1,50,000.")).toBeInTheDocument()
  })

  it("rejects non-https product links on the client too", async () => {
    const user = userEvent.setup()
    renderForm("physical")
    await user.type(screen.getByLabelText(/^title/i), "Coffee Machine")
    await user.type(screen.getByLabelText(/price/i), "18999")
    await user.type(screen.getByLabelText(/where to buy it/i), "http://shop.example.com")
    await user.click(screen.getByRole("button", { name: /add to wishlist/i }))

    expect(await screen.findByText(/starting with https:\/\//)).toBeInTheDocument()
    expect(saveWishlistItemAction).not.toHaveBeenCalled()
  })

  it("sends raw values to the server, shows server field errors, and navigates on success", async () => {
    const user = userEvent.setup()
    renderForm()
    await user.type(screen.getByLabelText(/^title/i), "Singapore Honeymoon")
    await user.type(screen.getByLabelText(/target amount/i), "1,50,000")

    saveWishlistItemAction.mockResolvedValueOnce({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check the suggested amounts.",
        fields: { suggestedAmounts: ["Suggested amounts must be between ₹501 and ₹5,00,000"] },
      },
    })
    await user.click(screen.getByRole("button", { name: /add to wishlist/i }))
    expect(await screen.findByText(/between ₹501 and ₹5,00,000/)).toBeInTheDocument()
    expect(saveWishlistItemAction).toHaveBeenCalledWith(
      expect.objectContaining({
        itemType: "cash",
        title: "Singapore Honeymoon",
        targetAmount: "1,50,000",
      }),
      { itemId: undefined, onboarding: false }
    )
    expect(push).not.toHaveBeenCalled()

    saveWishlistItemAction.mockResolvedValueOnce({ ok: true, data: { itemId: "x" } })
    await user.click(screen.getByRole("button", { name: /add to wishlist/i }))
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dashboard/wishlist"))
  })
})
