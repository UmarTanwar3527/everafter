import Link from "next/link"

import { StatusMessage } from "@/components/layout/status-message"
import { Button } from "@/components/ui/button"

/** Missing dashboard records, including anything that belongs to another couple (never revealed). */
export default function DashboardNotFound() {
  return (
    <StatusMessage
      eyebrow="Not found"
      title="We couldn't find that"
      description="It may have been deleted, or the link may be incorrect."
    >
      <Button asChild>
        <Link href="/dashboard/wishlist">Go to your wishlist</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/dashboard">Back to overview</Link>
      </Button>
    </StatusMessage>
  )
}
