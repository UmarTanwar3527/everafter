import type { Metadata } from "next"
import Link from "next/link"
import { MailCheckIcon } from "lucide-react"

import { AuthHeading } from "@/components/auth/auth-heading"
import { ResendVerificationForm } from "@/components/auth/resend-verification-form"

export const metadata: Metadata = {
  title: "Verify your email",
  description: "Confirm your email address to start your EverAfter wishlist.",
}

export default function VerifyEmailPage() {
  return (
    <>
      <MailCheckIcon className="mb-6 size-10 text-rosewood-deep" aria-hidden="true" />
      <AuthHeading
        title="Check your inbox"
        description="We sent you a link to confirm your email address. Open it on this device to continue — it may take a minute to arrive, so check your spam folder too."
      />
      <p className="mb-4 text-sm font-medium">Didn&rsquo;t receive it? Send it again:</p>
      <ResendVerificationForm />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already confirmed?{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
