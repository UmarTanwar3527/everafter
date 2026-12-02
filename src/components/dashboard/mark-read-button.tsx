"use client"

import { useTransition } from "react"
import { CheckCheckIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { markAllNotificationsReadAction } from "@/features/notifications/actions"

export function MarkReadButton() {
  const [pending, startTransition] = useTransition()
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() => startTransition(async () => void (await markAllNotificationsReadAction()))}
    >
      <CheckCheckIcon aria-hidden="true" />
      Mark all as read
    </Button>
  )
}
