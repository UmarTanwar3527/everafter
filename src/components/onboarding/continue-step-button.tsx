"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowRightIcon, LoaderCircleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { continueOnboardingAction } from "@/features/weddings/actions"

/** Moves onboarding forward from a step without a form (first item already added, preview approved). */
export function ContinueStepButton({ step, label }: { step: 5 | 6; label: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function proceed() {
    setError(null)
    startTransition(async () => {
      const result = await continueOnboardingAction(step)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      router.push(result.data.next)
    })
  }

  return (
    <div className="grid justify-items-end gap-2">
      <Button size="lg" onClick={proceed} disabled={pending}>
        {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
        {pending ? "Saving…" : label}
        {pending ? null : <ArrowRightIcon aria-hidden="true" />}
      </Button>
      <p aria-live="polite" className="text-sm font-medium text-destructive">
        {error}
      </p>
    </div>
  )
}
