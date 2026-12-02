import type { Metadata } from "next"

import { AuthHeading } from "@/components/auth/auth-heading"
import { ResetPasswordForm } from "@/components/auth/reset-password-form"

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for your EverAfter account.",
}

/** Reached from the emailed reset link via /auth/confirm, which establishes a recovery session. */
export default function ResetPasswordPage() {
  return (
    <>
      <AuthHeading
        title="Choose a new password"
        description="Pick something memorable that you don't use anywhere else."
      />
      <ResetPasswordForm />
    </>
  )
}
