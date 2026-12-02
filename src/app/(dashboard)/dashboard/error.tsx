"use client"

import Link from "next/link"

import { StatusMessage } from "@/components/layout/status-message"
import { Button } from "@/components/ui/button"

/** Unexpected failures in the dashboard (e.g. the database is unreachable). Expected errors are shown inline. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined

  return (
    <StatusMessage
      eyebrow="Something went wrong"
      title="We couldn't load this page"
      description={
        <>
          Your wedding and wishlist are safe — this is a temporary problem on our side. Please try
          again in a moment.
          {digest ? <span className="mt-2 block text-sm">Reference: {digest}</span> : null}
        </>
      }
    >
      <Button onClick={() => retry()}>Try again</Button>
      <Button asChild variant="outline">
        <Link href="/dashboard">Back to overview</Link>
      </Button>
    </StatusMessage>
  )
}
