import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const inviteMemberAction = vi.fn()
vi.mock("@/features/members/actions", () => ({
  inviteMemberAction: (input: unknown) => inviteMemberAction(input),
}))

const { InviteForm } = await import("@/components/members/invite-form")

const LINK = `https://everafter.example/invite/${"a".repeat(43)}`

describe("InviteForm", () => {
  beforeEach(() => inviteMemberAction.mockReset())

  it("validates the email before calling the server", async () => {
    const user = userEvent.setup()
    render(<InviteForm />)
    await user.type(screen.getByLabelText(/their email/i), "not-an-email")
    await user.click(screen.getByRole("button", { name: /send invitation/i }))

    expect(await screen.findByText("Please enter a valid email address")).toBeInTheDocument()
    expect(screen.getByLabelText(/their email/i)).toHaveAttribute("aria-invalid", "true")
    expect(inviteMemberAction).not.toHaveBeenCalled()
  })

  it("sends the invitation and shows the link to share, saying honestly whether it was emailed", async () => {
    inviteMemberAction.mockResolvedValue({
      ok: true,
      data: { url: LINK, expiresAt: "2026-12-12T00:00:00Z", emailed: false },
    })
    const user = userEvent.setup()
    render(<InviteForm />)
    await user.type(screen.getByLabelText(/their email/i), "Meera@Example.com")
    await user.selectOptions(screen.getByLabelText(/what they can do/i), "editor")
    expect(screen.getByText(/can't publish or change the address/i)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /send invitation/i }))

    expect(inviteMemberAction).toHaveBeenCalledWith({ email: "meera@example.com", role: "editor" })
    expect(await screen.findByText("Invitation created")).toBeInTheDocument()
    expect(screen.getByText(/share this link with meera@example.com/i)).toBeInTheDocument()
    expect(screen.getByDisplayValue(LINK)).toBeInTheDocument()
    expect(screen.getByLabelText(/their email/i)).toHaveValue("")
  })

  it("shows the server's reason when the invitation can't be created", async () => {
    inviteMemberAction.mockResolvedValue({
      ok: false,
      error: {
        code: "CONFLICT",
        message: "That person can already manage this wedding page.",
        fields: { email: ["They're already part of this wedding page."] },
      },
    })
    const user = userEvent.setup()
    render(<InviteForm />)
    await user.type(screen.getByLabelText(/their email/i), "priya@example.com")
    await user.click(screen.getByRole("button", { name: /send invitation/i }))

    expect(
      await screen.findByText("That person can already manage this wedding page.")
    ).toBeInTheDocument()
    expect(screen.getByText("They're already part of this wedding page.")).toBeInTheDocument()
  })
})
