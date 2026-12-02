"use client"

import { useState, useTransition } from "react"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { reviewReportAction } from "@/features/admin/actions"

/** Records the decision on a guest report (support staff and administrators). */
export function ReportReviewForm({ reportId, status }: { reportId: string; status: string }) {
  const [next, setNext] = useState(status === "open" ? "reviewing" : status)
  const [notes, setNotes] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        setError(null)
        setSaved(false)
        startTransition(async () => {
          const result = await reviewReportAction({ reportId, status: next, notes })
          if (!result.ok) setError(result.error.fields?.notes?.[0] ?? result.error.message)
          else setSaved(true)
        })
      }}
    >
      {error ? (
        <Alert variant="error" title="Not saved">
          {error}
        </Alert>
      ) : null}
      {saved ? (
        <p role="status" className="text-sm text-success">
          Decision recorded.
        </p>
      ) : null}
      <div className="grid gap-1.5">
        <Label htmlFor={`report-${reportId}-status`}>Decision</Label>
        <NativeSelect
          id={`report-${reportId}-status`}
          value={next}
          onChange={(event) => setNext(event.target.value)}
        >
          <option value="reviewing">Reviewing</option>
          <option value="actioned">Actioned (we took action)</option>
          <option value="dismissed">Dismissed (no action needed)</option>
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`report-${reportId}-notes`}>Notes</Label>
        <Textarea
          id={`report-${reportId}-notes`}
          rows={2}
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="What did you check and decide?"
        />
      </div>
      <Button type="submit" size="sm" className="w-fit" disabled={pending}>
        Save decision
      </Button>
    </form>
  )
}
