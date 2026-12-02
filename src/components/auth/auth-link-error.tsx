"use client"

import { useSearchParams } from "next/navigation"

import { Alert } from "@/components/ui/alert"

const messages: Record<string, { title: string; body: string }> = {
  link_invalid: {
    title: "That link has expired or was already used",
    body: "Sign in below, or request a new verification or password-reset email.",
  },
  auth_unavailable: {
    title: "Sign-in isn't available yet",
    body: "We're still connecting our secure sign-in service. Please check back soon.",
  },
  account_suspended: {
    title: "This account is suspended",
    body: "You can't manage a wedding page from this account at the moment. Please contact EverAfter support.",
  },
  oauth_failed: {
    title: "We couldn't sign you in with Google",
    body: "Please try again, or sign in with your email and password.",
  },
}

/** Shows the outcome of an emailed auth link (?error=…). Rendered inside <Suspense>. */
export function AuthLinkError() {
  const code = useSearchParams().get("error")
  const message = code ? messages[code] : undefined
  if (!message) return null
  return (
    <Alert variant="error" title={message.title} className="mb-6">
      {message.body}
    </Alert>
  )
}
