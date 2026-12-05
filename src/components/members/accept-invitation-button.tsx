"use client"

import { useState, useTransition } from "react"
import type { Route } from "next"
import { useRouter } from "next/navigation"
import { HeartHandshakeIcon, LoaderCircleIcon } from "lucide-react"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { acceptInvitationAction } from "@/features/members/actions"

export function AcceptInvitationButton({ token }: { token: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function accept() {
    setError(null)
    startTransition(async () => {
      const result = await acceptInvitationAction(token)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      router.replace(result.data.next as Route)
    })
  }

  return (
    <div className="grid gap-4">
      {error ? (
        <Alert variant="error" title="We couldn't accept the invitation">
          {error}
        </Alert>
      ) : null}
      <Button size="lg" onClick={accept} disabled={pending}>
        {pending ? (
          <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
        ) : (
          <HeartHandshakeIcon aria-hidden="true" />
        )}
        {pending ? "Joining…" : "Accept and open the dashboard"}
      </Button>
    </div>
  )
}
