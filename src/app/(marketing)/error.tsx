"use client"

import Link from "next/link"

import { StatusMessage } from "@/components/layout/status-message"
import { Button } from "@/components/ui/button"

export default function MarketingError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error && "digest" in error ? String(error.digest) : undefined

  return (
    <StatusMessage
      eyebrow="Something went wrong"
      title="This page didn't load properly"
      description={
        <>
          Please try again in a moment.
          {digest ? <span className="mt-2 block text-sm">Reference: {digest}</span> : null}
        </>
      }
    >
      <Button onClick={() => retry()}>Try again</Button>
      <Button asChild variant="outline">
        <Link href="/">Back to home</Link>
      </Button>
    </StatusMessage>
  )
}
