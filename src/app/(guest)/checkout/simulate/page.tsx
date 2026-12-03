import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { FlaskConicalIcon } from "lucide-react"

import { GuestFlowSkeleton } from "@/components/contribution/guest-flow-skeleton"
import { SimulatedCheckout } from "@/components/contribution/simulated-checkout"
import { Container } from "@/components/layout/container"
import { Badge } from "@/components/ui/badge"
import { receiptQuerySchema } from "@/features/contributions/schemas"
import { coupleNames } from "@/features/weddings/types"
import { formatINR } from "@/lib/money"
import { getPaymentMode } from "@/lib/payments/config"
import { getReceipt } from "@/lib/payments/payment-service"

export const metadata: Metadata = { title: "Test checkout" }

/**
 * Development-only stand-in for Razorpay Checkout (PAYMENT_PROVIDER=test). The chosen outcome goes
 * through the same server pipeline as a real webhook. Unavailable in any other mode.
 */
export default function SimulatePage({ searchParams }: PageProps<"/checkout/simulate">) {
  return (
    <Container className="max-w-xl">
      <Suspense fallback={<GuestFlowSkeleton />}>
        <Simulate searchParams={searchParams} />
      </Suspense>
    </Container>
  )
}

async function Simulate({
  searchParams,
}: {
  searchParams: PageProps<"/checkout/simulate">["searchParams"]
}) {
  if (getPaymentMode() !== "simulated") notFound()
  const query = receiptQuerySchema.safeParse(await searchParams)
  if (!query.success) notFound()
  const receipt = await getReceipt(query.data.contribution, query.data.token)
  if (!receipt) notFound()

  return (
    <div className="grid gap-6 rounded-3xl border-2 border-dashed border-destructive/40 bg-card p-6 shadow-soft sm:p-10">
      <div className="grid gap-3 text-center">
        <FlaskConicalIcon className="mx-auto size-9 text-destructive" aria-hidden="true" />
        <Badge variant="test" className="mx-auto">
          Simulated payment — development only
        </Badge>
        <h1 className="font-heading text-3xl">Test checkout</h1>
        <p className="text-muted-foreground">
          {formatINR(receipt.totalAmount)} towards {receipt.itemTitle} for {coupleNames(receipt)}.
          No money moves. Choose what the &ldquo;bank&rdquo; should report.
        </p>
      </div>
      <SimulatedCheckout
        contributionId={receipt.id}
        token={query.data.token}
        status={receipt.status}
      />
    </div>
  )
}
