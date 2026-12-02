"use client"

import { useState, useTransition } from "react"
import { GlobeIcon, LoaderCircleIcon, LockIcon } from "lucide-react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { publishWeddingAction, unpublishWeddingAction } from "@/features/weddings/actions"

interface PublishControlsProps {
  isLive: boolean
  /** Editors can't publish; only the couple can. */
  canPublish: boolean
}

/** Publish / unpublish with clear feedback. The server re-checks every rule. */
export function PublishControls({ isLive, canPublish }: PublishControlsProps) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)

  if (!canPublish) {
    return (
      <p className="text-sm text-muted-foreground">
        Only the couple can publish or unpublish this page.
      </p>
    )
  }

  function publish() {
    setError(null)
    startTransition(async () => {
      // On success the action refreshes the page, which then renders the live state.
      const result = await publishWeddingAction()
      if (!result.ok) setError(result.error.message)
    })
  }

  function unpublish() {
    setError(null)
    startTransition(async () => {
      const result = await unpublishWeddingAction()
      if (!result.ok) setError(result.error.message)
      setConfirming(false)
    })
  }

  return (
    <div className="grid gap-3">
      {error ? (
        <Alert
          variant="error"
          title={isLive ? "Your page is still live" : "Your page isn't published yet"}
        >
          {error}
        </Alert>
      ) : null}

      {isLive ? (
        <Button variant="outline" onClick={() => setConfirming(true)} disabled={pending}>
          <LockIcon aria-hidden="true" />
          Unpublish page
        </Button>
      ) : (
        <Button onClick={publish} disabled={pending}>
          {pending ? (
            <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
          ) : (
            <GlobeIcon aria-hidden="true" />
          )}
          {pending ? "Publishing…" : "Publish my page"}
        </Button>
      )}

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Unpublish your page?"
        description={
          <>
            <p>Guests won&rsquo;t be able to open your page until you publish it again.</p>
            <p>Nothing is deleted: your wishlist, contributions and address are kept.</p>
          </>
        }
        confirmLabel="Unpublish"
        pendingLabel="Unpublishing…"
        pending={pending}
        onConfirm={unpublish}
      />
    </div>
  )
}
