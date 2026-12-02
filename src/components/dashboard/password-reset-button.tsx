"use client"

import { useState, useTransition } from "react"
import { KeyRoundIcon, LoaderCircleIcon } from "lucide-react"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { sendPasswordResetAction } from "@/features/account/actions"

/** Emails a password-reset link to the signed-in user (the same secure flow as "Forgot password"). */
export function PasswordResetButton() {
  const [pending, startTransition] = useTransition()
  const [outcome, setOutcome] = useState<{ ok: boolean; message: string } | null>(null)

  function send() {
    setOutcome(null)
    startTransition(async () => {
      const result = await sendPasswordResetAction()
      setOutcome(
        result.ok
          ? { ok: true, message: "Check your inbox for a link to choose a new password." }
          : { ok: false, message: result.error.message }
      )
    })
  }

  return (
    <div className="grid gap-3">
      <div aria-live="polite">
        {outcome ? (
          <Alert variant={outcome.ok ? "success" : "error"}>{outcome.message}</Alert>
        ) : null}
      </div>
      <div>
        <Button type="button" variant="outline" onClick={send} disabled={pending}>
          {pending ? (
            <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
          ) : (
            <KeyRoundIcon aria-hidden="true" />
          )}
          {pending ? "Sending…" : "Email me a password reset link"}
        </Button>
      </div>
    </div>
  )
}
