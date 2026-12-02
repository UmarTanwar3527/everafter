"use client"

import { useState, useTransition } from "react"
import { CalendarClockIcon, CircleCheckIcon, UndoIcon } from "lucide-react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Button } from "@/components/ui/button"
import { manageReservationAction } from "@/features/reservations/actions"
import type { CoupleReservationAction } from "@/features/reservations/schemas"

const DIALOGS: Record<
  CoupleReservationAction,
  { title: string; body: string; confirm: string; destructive?: boolean }
> = {
  release: {
    title: "Make this gift available again?",
    body: "The guest's reservation ends and other guests can choose this gift. Let the guest know if you've spoken to them.",
    confirm: "Release reservation",
    destructive: true,
  },
  mark_purchased: {
    title: "Mark this gift as bought?",
    body: "Use this if the guest told you they've bought it. Guests will see it as purchased.",
    confirm: "Mark as bought",
  },
  extend: {
    title: "Give the guest another week?",
    body: "The hold is extended by 7 days (up to 30 days in total).",
    confirm: "Extend hold",
  },
}

/** The couple's controls for an active reservation of one of their gifts. */
export function GiftReservationControls({
  reservationId,
  status,
  guestName,
}: {
  reservationId: string
  status: "reserved" | "purchased"
  guestName: string
}) {
  const [dialog, setDialog] = useState<CoupleReservationAction | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function run(action: CoupleReservationAction) {
    setError(null)
    startTransition(async () => {
      const result = await manageReservationAction(reservationId, action)
      if (!result.ok) setError(result.error.message)
      setDialog(null)
    })
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        {status === "reserved" ? (
          <>
            <Button size="sm" variant="outline" onClick={() => setDialog("mark_purchased")}>
              <CircleCheckIcon aria-hidden="true" />
              Mark as bought
              <span className="sr-only"> (reserved by {guestName})</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDialog("extend")}>
              <CalendarClockIcon aria-hidden="true" />
              Extend hold
            </Button>
          </>
        ) : null}
        <Button size="sm" variant="ghost" onClick={() => setDialog("release")}>
          <UndoIcon aria-hidden="true" />
          {status === "reserved" ? "Release" : "Undo purchase"}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      {dialog ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => (open ? undefined : setDialog(null))}
          title={DIALOGS[dialog].title}
          description={<p>{DIALOGS[dialog].body}</p>}
          confirmLabel={DIALOGS[dialog].confirm}
          variant={DIALOGS[dialog].destructive ? "destructive" : "default"}
          pending={pending}
          onConfirm={() => run(dialog)}
        />
      ) : null}
    </div>
  )
}
