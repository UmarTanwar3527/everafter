"use client"

import { useState, useTransition } from "react"
import { BanIcon, RotateCcwIcon } from "lucide-react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Textarea } from "@/components/ui/textarea"
import { setUserSuspensionAction, setWeddingSuspensionAction } from "@/features/admin/actions"

/** Suspend or restore a user account or a wedding page, with a recorded reason. */
export function SuspensionForm({
  target,
  id,
  suspended,
  label,
}: {
  target: "user" | "wedding"
  id: string
  suspended: boolean
  label: string
}) {
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()

  function submit() {
    setError(null)
    startTransition(async () => {
      const input = { suspend: !suspended, reason }
      const result =
        target === "user"
          ? await setUserSuspensionAction({ ...input, userId: id })
          : await setWeddingSuspensionAction({ ...input, weddingId: id })
      setConfirming(false)
      if (!result.ok) setError(result.error.fields?.reason?.[0] ?? result.error.message)
      else setReason("")
    })
  }

  return (
    <div className="grid gap-4">
      {error ? (
        <Alert variant="error" title="Not saved">
          {error}
        </Alert>
      ) : null}
      <FormField
        id={`${target}-suspension-reason`}
        label={suspended ? "Note (optional)" : "Reason"}
        description={
          suspended
            ? "Restoring makes everything visible again."
            : `Shared with the ${target === "user" ? "account holder" : "couple"} by email and recorded in the audit log.`
        }
      >
        {(control) => (
          <Textarea
            {...control}
            rows={3}
            maxLength={1000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
      </FormField>
      <Button
        type="button"
        variant={suspended ? "default" : "destructive"}
        className="w-fit"
        onClick={() => setConfirming(true)}
      >
        {suspended ? <RotateCcwIcon aria-hidden="true" /> : <BanIcon aria-hidden="true" />}
        {suspended ? `Restore ${label}` : `Suspend ${label}`}
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={suspended ? `Restore this ${label}?` : `Suspend this ${label}?`}
        description={
          <p>
            {suspended
              ? "Access is restored immediately and the owner is emailed."
              : target === "user"
                ? "They're signed out of their dashboard immediately, their wedding pages disappear for guests, and they're emailed the reason."
                : "Guests immediately see 'page not found', and the couple is emailed the reason. Money already received is unaffected."}
          </p>
        }
        confirmLabel={suspended ? "Restore" : "Suspend"}
        variant={suspended ? "default" : "destructive"}
        pending={pending}
        onConfirm={submit}
      />
    </div>
  )
}
