import type { Route } from "next"
import Link from "next/link"
import { LoaderCircleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export type FormMode = "onboarding" | "dashboard"

/** Props shared by the wedding section forms, used both in onboarding and in the dashboard. */
export interface WeddingFormProps<T> {
  mode: FormMode
  defaultValues: T
  /** Onboarding: link back to the previous step. */
  backHref?: Route
}

/** Submit row shared by the wedding forms. */
export function FormActions({
  mode,
  pending,
  backHref,
  submitLabel,
}: {
  mode: FormMode
  pending: boolean
  backHref?: Route
  submitLabel?: string
}) {
  const label = submitLabel ?? (mode === "onboarding" ? "Save and continue" : "Save changes")
  return (
    <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
      {backHref ? (
        <Button asChild variant="ghost">
          <Link href={backHref}>Back</Link>
        </Button>
      ) : (
        <span />
      )}
      <Button type="submit" size={mode === "onboarding" ? "lg" : "default"} disabled={pending}>
        {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
        {pending ? "Saving…" : label}
      </Button>
    </div>
  )
}
