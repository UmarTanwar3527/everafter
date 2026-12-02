"use client"

import { useState, useTransition } from "react"
import { CalendarClockIcon, CircleCheckIcon, XIcon } from "lucide-react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { reservationAction } from "@/features/reservations/actions"
import type { GuestReservationAction } from "@/features/reservations/schemas"

type Pending = GuestReservationAction | null

const DIALOGS: Record<
  GuestReservationAction,
  { title: string; body: string; confirm: string; destructive?: boolean }
> = {
  confirm_purchase: {
    title: "Mark this gift as bought?",
    body: "The couple will be told you've bought it, and it will show as purchased on their page. EverAfter doesn't check with the retailer.",
    confirm: "Yes, I've bought it",
  },
  cancel: {
    title: "Release this gift?",
    body: "Your reservation ends now and other guests can choose this gift. You can't undo this.",
    confirm: "Release the gift",
    destructive: true,
  },
  extend: {
    title: "Hold it for another week?",
    body: "Your reservation will be extended by 7 days (up to 30 days in total).",
    confirm: "Extend my hold",
  },
}

/** Actions on a guest's own reservation (the secret link proves who they are). */
export function ReservationActions({
  token,
  canPurchase,
  canCancel,
  canExtend,
}: {
  token: string
  canPurchase: boolean
  canCancel: boolean
  canExtend: boolean
}) {
  const [dialog, setDialog] = useState<Pending>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function run(action: GuestReservationAction) {
    setError(null)
    startTransition(async () => {
      const result = await reservationAction(token, action)
      if (!result.ok) setError(result.error.message)
      setDialog(null)
    })
  }

  if (!canPurchase && !canCancel && !canExtend) return null

  return (
    <div className="grid gap-3">
      {error ? (
        <Alert variant="error" title="That didn't work">
          {error}
        </Alert>
      ) : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {canPurchase ? (
          <Button onClick={() => setDialog("confirm_purchase")}>
            <CircleCheckIcon aria-hidden="true" />
            I&rsquo;ve bought it
          </Button>
        ) : null}
        {canExtend ? (
          <Button variant="outline" onClick={() => setDialog("extend")}>
            <CalendarClockIcon aria-hidden="true" />
            Hold for another week
          </Button>
        ) : null}
        {canCancel ? (
          <Button variant="ghost" onClick={() => setDialog("cancel")}>
            <XIcon aria-hidden="true" />
            Release this gift
          </Button>
        ) : null}
      </div>
      {dialog ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open ? undefined : setDialog(null))}
          title={DIALOGS[dialog].title}
          description={<p>{DIALOGS[dialog].body}</p>}
          confirmLabel={DIALOGS[dialog].confirm}
          variant={DIALOGS[dialog].destructive ? "destructive" : "default"}
          pending={isPending}
          onConfirm={() => run(dialog)}
        />
      ) : null}
    </div>
  )
}
