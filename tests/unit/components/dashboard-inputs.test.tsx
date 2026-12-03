import { useState } from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { OnboardingProgress } from "@/components/onboarding/onboarding-progress"
import { ToggleField } from "@/components/ui/toggle-field"
import { AmountChipsField } from "@/components/wishlist/amount-chips-field"

function Chips({ initial }: { initial: string[] }) {
  const [value, setValue] = useState(initial)
  return (
    <AmountChipsField
      id="amounts"
      label="Suggested amounts"
      value={value}
      onChange={setValue}
      max={3}
    />
  )
}

describe("AmountChipsField", () => {
  it("groups the chips under the field's legend and gives the input its own label", () => {
    render(<Chips initial={[]} />)
    expect(screen.getByRole("group", { name: "Suggested amounts" })).toBeInTheDocument()
    expect(
      screen.getByRole("textbox", { name: "Add a suggested amount in rupees" })
    ).toBeInTheDocument()
  })

  it("adds amounts in order, formats them in rupees and removes them", async () => {
    const user = userEvent.setup()
    render(<Chips initial={["501"]} />)

    await user.type(screen.getByLabelText("Add a suggested amount in rupees"), "1,001{Enter}")
    await user.type(screen.getByLabelText("Add a suggested amount in rupees"), "101")
    await user.click(screen.getByRole("button", { name: "Add" }))

    const chips = screen.getAllByRole("listitem").map((item) => item.textContent)
    expect(chips).toEqual(["₹101", "₹501", "₹1,001"])

    await user.click(screen.getByRole("button", { name: "Remove ₹501" }))
    expect(screen.queryByText("₹501")).not.toBeInTheDocument()
  })

  it("explains duplicates and invalid amounts, and stops at the maximum", async () => {
    const user = userEvent.setup()
    render(<Chips initial={["101", "501"]} />)
    const input = screen.getByLabelText("Add a suggested amount in rupees")

    await user.type(input, "501{Enter}")
    expect(screen.getByRole("alert")).toHaveTextContent("₹501 is already suggested")
    await user.clear(input)
    await user.type(input, "12.5{Enter}")
    expect(screen.getByRole("alert")).toHaveTextContent("whole-rupee amount")

    await user.clear(input)
    await user.type(input, "2001{Enter}")
    expect(screen.getByLabelText("Add a suggested amount in rupees")).toBeDisabled()
  })
})

describe("ToggleField", () => {
  it("is a named switch whose description is announced separately", async () => {
    const user = userEvent.setup()
    render(
      <ToggleField
        id="names"
        label="Show contributor names"
        description="Guests see who gave."
        defaultChecked
      />
    )
    const toggle = screen.getByRole("switch", { name: "Show contributor names" })
    expect(toggle).toBeChecked()
    expect(toggle).toHaveAccessibleDescription("Guests see who gave.")
    await user.click(screen.getByText("Guests see who gave."))
    expect(toggle).not.toBeChecked()
  })
})

describe("OnboardingProgress", () => {
  it("marks the current step and links only to unlocked steps", () => {
    render(<OnboardingProgress current={4} furthest={5} />)
    expect(screen.getByText("Step 4 of 7")).toBeInTheDocument()
    expect(screen.getByText(/make it yours \(current step\)/i).closest("li")).toHaveAttribute(
      "aria-current",
      "step"
    )
    expect(screen.getByRole("link", { name: /about you two/i })).toHaveAttribute(
      "href",
      "/onboarding/couple"
    )
    expect(screen.getByRole("link", { name: /your first dream/i })).toHaveAttribute(
      "href",
      "/onboarding/first-item"
    )
    expect(screen.queryByRole("link", { name: /preview/i })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /publish/i })).not.toBeInTheDocument()
    // Seven bars, so "Step 4 of 7" is the fourth; the account step is done and not a link.
    expect(screen.getAllByRole("listitem")).toHaveLength(7)
    expect(screen.getAllByRole("listitem")[3]).toHaveAttribute("aria-current", "step")
    expect(screen.getByText(/account \(completed\)/i)).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /account/i })).not.toBeInTheDocument()
  })
})
