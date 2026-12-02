import type { Metadata } from "next"
import { Suspense } from "react"

import { CheckoutResult } from "@/components/contribution/checkout-result"
import { GuestFlowSkeleton } from "@/components/contribution/guest-flow-skeleton"
import { Container } from "@/components/layout/container"

export const metadata: Metadata = { title: "Payment not completed" }

export default function CheckoutFailedPage({ searchParams }: PageProps<"/checkout/failed">) {
  return (
    <Container>
      <Suspense fallback={<GuestFlowSkeleton label="Loading your contribution…" />}>
        <CheckoutResult page="failed" searchParams={searchParams} />
      </Suspense>
    </Container>
  )
}
