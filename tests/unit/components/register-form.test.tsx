import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

const registerAction = vi.fn()
const replace = vi.fn()
const refresh = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, refresh }) }))
vi.mock("@/features/auth/actions", () => ({
  registerAction: (input: unknown) => registerAction(input),
}))

const { RegisterForm } = await import("@/components/auth/register-form")

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/full name/i), "Priya Sharma")
  await user.type(screen.getByLabelText(/^email/i), "priya@example.com")
  await user.type(screen.getByLabelText(/^password/i), "wedding2027")
  await user.type(screen.getByLabelText(/confirm password/i), "wedding2027")
}

describe("RegisterForm", () => {
  beforeEach(() => registerAction.mockReset())

  it("shows inline, accessible errors and does not call the server when invalid", async () => {
    const user = userEvent.setup()
    render(<RegisterForm />)

    await user.click(screen.getByRole("button", { name: /create account/i }))

    expect(await screen.findByText("Please enter your full name")).toBeInTheDocument()
    expect(screen.getByText("Please enter your email address")).toBeInTheDocument()
    const nameInput = screen.getByLabelText(/full name/i)
    expect(nameInput).toHaveAttribute("aria-invalid", "true")
    expect(nameInput).toHaveAttribute("aria-describedby", "fullName-error")
    expect(registerAction).not.toHaveBeenCalled()
  })

  it("submits valid values and shows the server's message when accounts are unavailable", async () => {
    registerAction.mockResolvedValue({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: "Accounts aren't open yet." },
    })
    const user = userEvent.setup()
    render(<RegisterForm />)

    await fillValidForm(user)
    await user.click(screen.getByRole("button", { name: /create account/i }))

    await waitFor(() => expect(registerAction).toHaveBeenCalledTimes(1))
    expect(registerAction).toHaveBeenCalledWith({
      fullName: "Priya Sharma",
      email: "priya@example.com",
      password: "wedding2027",
      confirmPassword: "wedding2027",
    })
    expect(await screen.findByRole("alert")).toHaveTextContent("Accounts aren't open yet.")
  })

  it("maps server field errors onto the matching inputs", async () => {
    registerAction.mockResolvedValue({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Please check the highlighted fields.",
        fields: { email: ["Email rejected by server"] },
      },
    })
    const user = userEvent.setup()
    render(<RegisterForm />)

    await fillValidForm(user)
    await user.click(screen.getByRole("button", { name: /create account/i }))

    expect(await screen.findByText("Email rejected by server")).toBeInTheDocument()
    expect(screen.getByLabelText(/^email/i)).toHaveAttribute("aria-invalid", "true")
  })

  it("goes straight into the app when the account is ready immediately", async () => {
    registerAction.mockResolvedValue({ ok: true, data: { redirectTo: "/dashboard" } })
    const user = userEvent.setup()
    render(<RegisterForm />)

    await fillValidForm(user)
    await user.click(screen.getByRole("button", { name: /create account/i }))

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"))
    expect(refresh).toHaveBeenCalled()
    expect(screen.queryByText("Check your inbox")).not.toBeInTheDocument()
  })

  it("confirms by email once the account is created", async () => {
    registerAction.mockResolvedValue({ ok: true, data: { redirectTo: null } })
    const user = userEvent.setup()
    render(<RegisterForm />)

    await fillValidForm(user)
    await user.click(screen.getByRole("button", { name: /create account/i }))

    expect(await screen.findByText("Check your inbox")).toBeInTheDocument()
    expect(screen.getByText("priya@example.com")).toBeInTheDocument()
  })
})
