import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"

import { AuthHeading } from "@/components/auth/auth-heading"
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button"
import { AuthLinkError } from "@/components/auth/auth-link-error"
import { LoginForm } from "@/components/auth/login-form"
import { publicEnv } from "@/config/public-env"

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to manage your EverAfter wedding wishlist.",
}

export default function LoginPage() {
  return (
    <>
      <AuthHeading
        title="Welcome back"
        description="Sign in to manage your wedding page and wishlist."
      />
      {/* Reads ?error= from the URL, so it streams in; the form itself stays static. */}
      <Suspense fallback={null}>
        <AuthLinkError />
      </Suspense>
      {publicEnv.googleAuthEnabled ? <GoogleSignInButton /> : null}
      <LoginForm />
      <p className="mt-8 text-center text-sm text-muted-foreground">
        New to EverAfter?{" "}
        <Link
          href="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create your wishlist
        </Link>
      </p>
    </>
  )
}
