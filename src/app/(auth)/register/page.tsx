import type { Metadata } from "next"
import Link from "next/link"

import { AuthHeading } from "@/components/auth/auth-heading"
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button"
import { RegisterForm } from "@/components/auth/register-form"
import { publicEnv } from "@/config/public-env"

export const metadata: Metadata = {
  title: "Create your wishlist",
  description: "Create your EverAfter account and start your wedding wishlist.",
}

export default function RegisterPage() {
  return (
    <>
      <AuthHeading
        title="Create your wishlist"
        description="Start with your account. Next, you'll add your wedding details and your first dream."
      />
      {publicEnv.googleAuthEnabled ? <GoogleSignInButton /> : null}
      <RegisterForm />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
      <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
        By creating an account you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2 hover:text-espresso">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2 hover:text-espresso">
          Privacy Policy
        </Link>
        .
      </p>
    </>
  )
}
