"use client"

import { useState, useTransition } from "react"
import type { Route } from "next"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CircleCheckIcon, CircleXIcon, HourglassIcon } from "lucide-react"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { simulatePaymentAction } from "@/features/contributions/actions"

/** Outcome buttons for the development payment simulator. */
export function SimulatedCheckout({
  contributionId,
  token,
  status,
}: {
  contributionId: string
  token: string
  status: string
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const query = `contribution=${contributionId}&token=${token}`

  function simulate(outcome: "captured" | "failed") {
    setError(null)
    startTransition(async () => {
      const result = await simulatePaymentAction({ contribution: contributionId, token, outcome })
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      router.push(`/checkout/${outcome === "captured" ? "success" : "failed"}?${query}` as Route)
    })
  }

  if (status !== "pending") {
    return (
      <Alert title="This checkout is finished">
        Its status is &ldquo;{status}&rdquo;.{" "}
        <Link href={`/checkout/pending?${query}` as Route} className="underline">
          See the result
        </Link>
      </Alert>
    )
  }

  return (
    <div className="grid gap-3">
      {error ? (
        <Alert variant="error" title="Simulation failed">
          {error}
        </Alert>
      ) : null}
      <Button size="lg" onClick={() => simulate("captured")} disabled={pending}>
        <CircleCheckIcon aria-hidden="true" />
        Simulate a successful payment
      </Button>
      <Button size="lg" variant="outline" onClick={() => simulate("failed")} disabled={pending}>
        <CircleXIcon aria-hidden="true" />
        Simulate a failed payment
      </Button>
      <Button asChild size="lg" variant="ghost">
        <Link href={`/checkout/pending?${query}` as Route}>
          <HourglassIcon aria-hidden="true" />
          Leave it pending (no webhook)
        </Link>
      </Button>
    </div>
  )
}
