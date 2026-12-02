import type { Metadata } from "next"
import { Suspense } from "react"

import { CheckoutResult } from "@/components/contribution/checkout-result"
import { GuestFlowSkeleton } from "@/components/contribution/guest-flow-skeleton"
import { Container } from "@/components/layout/container"

export const metadata: Metadata = { title: "Thank you" }

export default function CheckoutSuccessPage({ searchParams }: PageProps<"/checkout/success">) {
  return (
    <Container>
      <Suspense fallback={<GuestFlowSkeleton label="Loading your contribution…" />}>
        <CheckoutResult page="success" searchParams={searchParams} />
      </Suspense>
    </Container>
  )
}
