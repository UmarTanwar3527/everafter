import type { Metadata } from "next"
import { Suspense } from "react"

import { CheckoutResult } from "@/components/contribution/checkout-result"
import { GuestFlowSkeleton } from "@/components/contribution/guest-flow-skeleton"
import { Container } from "@/components/layout/container"

export const metadata: Metadata = { title: "Confirming your payment" }

export default function CheckoutPendingPage({ searchParams }: PageProps<"/checkout/pending">) {
  return (
    <Container>
      <Suspense fallback={<GuestFlowSkeleton label="Loading your contribution…" />}>
        <CheckoutResult page="pending" searchParams={searchParams} />
      </Suspense>
    </Container>
  )
}
