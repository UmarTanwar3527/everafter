"use client"

import { useEffect, useRef, useState } from "react"
import type { Route } from "next"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { LoaderCircleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { checkContributionStatusAction } from "@/features/contributions/actions"

const SCHEDULE_MS = [2000, 3000, 4000, 5000, 8000, 10000]
const GIVE_UP_AFTER_MS = 4 * 60 * 1000

/**
 * Polls the server (which asks the payment provider if the webhook is late) until the contribution is
 * confirmed or has failed, then moves to the matching page. After a few minutes it stops and explains
 * that confirmation will follow by email.
 */
export function PendingStatus({
  contributionId,
  token,
  expired,
  retryHref,
  weddingHref,
}: {
  contributionId: string
  token: string
  expired: boolean
  retryHref: Route
  weddingHref: Route
}) {
  const router = useRouter()
  const [gaveUp, setGaveUp] = useState(false)
  const started = useRef(0)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempt = 0
    started.current = Date.now()

    const check = async () => {
      if (cancelled) return
      const result = await checkContributionStatusAction({
        contribution: contributionId,
        token,
      }).catch(() => null)
      if (cancelled) return
      const status = result?.ok ? result.data.status : null
      if (status === "paid" || status === "partially_refunded" || status === "refunded") {
        router.replace(`/checkout/success?contribution=${contributionId}&token=${token}` as Route)
        return
      }
      if (status === "failed") {
        router.replace(`/checkout/failed?contribution=${contributionId}&token=${token}` as Route)
        return
      }
      if (Date.now() - started.current > GIVE_UP_AFTER_MS) {
        setGaveUp(true)
        return
      }
      timer = setTimeout(check, SCHEDULE_MS[Math.min(attempt++, SCHEDULE_MS.length - 1)])
    }

    timer = setTimeout(check, expired ? 0 : SCHEDULE_MS[0])
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [contributionId, token, expired, router])

  return (
    <div className="grid gap-4" aria-live="polite">
      {gaveUp || expired ? (
        <>
          <p className="text-sm text-muted-foreground">
            {expired
              ? "You can start a new contribution at any time."
              : "This is taking longer than usual. You can safely close this page: if your payment went through, it will be confirmed automatically and you'll receive a receipt by email."}
          </p>
          <div className="flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild variant="outline">
              <Link href={weddingHref}>Back to the wishlist</Link>
            </Button>
            {expired ? (
              <Button asChild>
                <Link href={retryHref}>Start again</Link>
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <p className="inline-flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground">
          <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
          Checking with your bank…
        </p>
      )}
    </div>
  )
}
