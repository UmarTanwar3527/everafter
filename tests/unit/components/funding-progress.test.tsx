import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { FundingProgress } from "@/components/wishlist/funding-progress"

describe("FundingProgress", () => {
  it("shows verified amounts, percentage and remaining in INR", () => {
    render(<FundingProgress raised={9_750_000} target={15_000_000} contributors={23} />)

    const meter = screen.getByRole("progressbar", { name: "Funding progress" })
    expect(meter).toHaveAttribute("aria-valuenow", "65")
    expect(meter).toHaveAttribute("aria-valuetext", "65% funded")
    expect(screen.getByText("₹97,500")).toBeInTheDocument()
    expect(screen.getByText(/of ₹1,50,000/)).toBeInTheDocument()
    expect(screen.getByText(/23 loved ones · ₹52,500 to go/)).toBeInTheDocument()
  })

  it("hides amounts when the couple keeps them private", () => {
    render(<FundingProgress raised={9_750_000} target={15_000_000} showAmounts={false} />)

    expect(screen.queryByText("₹97,500")).not.toBeInTheDocument()
    expect(screen.queryByText(/to go/)).not.toBeInTheDocument()
    expect(screen.getByText("Goal ₹1,50,000")).toBeInTheDocument()
    expect(screen.getByText("Still growing")).toBeInTheDocument()
  })

  it("celebrates a fully funded dream and uses singular wording", () => {
    render(<FundingProgress raised={7_500_000} target={7_500_000} contributors={1} />)

    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100")
    expect(screen.getByText(/1 loved one · Dream fully funded/)).toBeInTheDocument()
  })
})
