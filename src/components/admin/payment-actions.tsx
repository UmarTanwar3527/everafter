"use client"

import { useState, useTransition } from "react"
import { RefreshCwIcon, Undo2Icon } from "lucide-react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  reconcilePaymentAction,
  refundContributionAction,
  reprocessEventAction,
} from "@/features/admin/actions"
import { formatINR, type Paise } from "@/lib/money"

/** Issue a full or partial refund through the payment provider. */
export function RefundForm({
  contributionId,
  refundable,
}: {
  contributionId: string
  refundable: Paise
}) {
  const [amount, setAmount] = useState(String(refundable / 100))
  const [reason, setReason] = useState("")
  const [message, setMessage] = useState<{ kind: "error" | "success"; text: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [pending, startTransition] = useTransition()

  function submit() {
    setMessage(null)
    startTransition(async () => {
      const result = await refundContributionAction({ contributionId, amount, reason })
      setConfirming(false)
      if (!result.ok) {
        const fields = result.error.fields
        setMessage({
          kind: "error",
          text: fields?.amount?.[0] ?? fields?.reason?.[0] ?? result.error.message,
        })
        return
      }
      setReason("")
      setMessage({
        kind: "success",
        text:
          result.data.status === "processed"
            ? "Refund processed. The guest and the couple are being notified."
            : result.data.status === "pending"
              ? "Refund requested. It will be recorded as processed when the provider confirms it."
              : "The provider reported the refund as failed.",
      })
    })
  }

  return (
    <div className="grid gap-4">
      {message ? (
        <Alert
          variant={message.kind === "error" ? "error" : "success"}
          title={message.kind === "error" ? "Not refunded" : "Done"}
        >
          {message.text}
        </Alert>
      ) : null}
      <FormField
        id="refund-amount"
        label="Amount (₹)"
        description={`Up to ${formatINR(refundable)} can be refunded.`}
      >
        {(control) => (
          <Input
            {...control}
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        )}
      </FormField>
      <FormField id="refund-reason" label="Reason" description="Recorded in the audit log.">
        {(control) => (
          <Textarea
            {...control}
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
      </FormField>
      <Button
        type="button"
        variant="destructive"
        className="w-fit"
        onClick={() => setConfirming(true)}
      >
        <Undo2Icon aria-hidden="true" />
        Refund
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Send this refund?"
        description={
          <p>
            Money is returned to the guest through the payment provider. This can&rsquo;t be undone.
          </p>
        }
        confirmLabel="Send refund"
        variant="destructive"
        pending={pending}
        onConfirm={submit}
      />
    </div>
  )
}

/** Asks the provider for the latest state of a payment (missed webhooks). */
export function ReconcileButton({ paymentId }: { paymentId: string }) {
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await reconcilePaymentAction(paymentId)
            setMessage(
              result.ok
                ? `Provider check: ${result.data.outcome.replaceAll("_", " ")}.`
                : result.error.message
            )
          })
        }
      >
        <RefreshCwIcon className={pending ? "animate-spin" : undefined} aria-hidden="true" />
        Check with the provider
      </Button>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {message}
      </p>
    </div>
  )
}

/** Re-runs a stored webhook event that failed. */
export function ReprocessButton({ eventId }: { eventId: string }) {
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await reprocessEventAction(eventId)
            setMessage(result.ok ? result.data.outcome.replaceAll("_", " ") : result.error.message)
          })
        }
      >
        Reprocess
      </Button>
      <span aria-live="polite" className="text-xs text-muted-foreground">
        {message}
      </span>
    </span>
  )
}
