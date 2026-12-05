"use client"

import { useState, useTransition } from "react"
import type { Route } from "next"
import { useRouter } from "next/navigation"
import { LogOutIcon, UserMinusIcon, XIcon } from "lucide-react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  leaveWeddingAction,
  removeMemberAction,
  revokeInvitationAction,
} from "@/features/members/actions"
import type { ActionResult } from "@/lib/action-result"

/** A button that confirms, runs one Server Action and shows its error inline. */
function ConfirmedAction({
  label,
  srLabel,
  icon,
  title,
  body,
  confirmLabel,
  run,
}: {
  label: string
  srLabel?: string
  icon: React.ReactNode
  title: string
  body: string
  confirmLabel: string
  run: () => Promise<ActionResult<unknown>>
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function confirm() {
    setError(null)
    startTransition(async () => {
      const result = await run()
      if (!result.ok) setError(result.error.message)
      setOpen(false)
    })
  }

  return (
    <div className="grid justify-items-end gap-1">
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        {icon}
        {label}
        {srLabel ? <span className="sr-only"> {srLabel}</span> : null}
      </Button>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      {open ? (
        <ConfirmDialog
          open
          onOpenChange={setOpen}
          title={title}
          description={<p>{body}</p>}
          confirmLabel={confirmLabel}
          variant="destructive"
          pending={pending}
          onConfirm={confirm}
        />
      ) : null}
    </div>
  )
}

export function RemoveMemberButton({ memberId, name }: { memberId: string; name: string }) {
  return (
    <ConfirmedAction
      label="Remove"
      srLabel={name}
      icon={<UserMinusIcon aria-hidden="true" />}
      title={`Remove ${name}?`}
      body="They'll no longer be able to open or change this wedding page. You can invite them again later."
      confirmLabel="Remove"
      run={() => removeMemberAction(memberId)}
    />
  )
}

export function RevokeInvitationButton({
  invitationId,
  email,
}: {
  invitationId: string
  email: string
}) {
  return (
    <ConfirmedAction
      label="Cancel"
      srLabel={`invitation for ${email}`}
      icon={<XIcon aria-hidden="true" />}
      title="Cancel this invitation?"
      body={`The link sent to ${email} will stop working. You can invite them again later.`}
      confirmLabel="Cancel invitation"
      run={() => revokeInvitationAction(invitationId)}
    />
  )
}

export function LeaveWeddingButton({ weddingTitle }: { weddingTitle: string }) {
  const router = useRouter()
  return (
    <ConfirmedAction
      label="Leave this wedding page"
      icon={<LogOutIcon aria-hidden="true" />}
      title={`Leave ${weddingTitle}?`}
      body="You'll no longer be able to open or change this wedding page unless the owner invites you again."
      confirmLabel="Leave"
      run={async () => {
        const result = await leaveWeddingAction()
        if (result.ok) router.replace(result.data.next as Route)
        return result
      }}
    />
  )
}
