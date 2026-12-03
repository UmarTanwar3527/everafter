import type { Route } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { CircleXIcon, HeartHandshakeIcon, HourglassIcon } from "lucide-react"

import { PendingStatus } from "@/components/contribution/pending-status"
import { SharePanel } from "@/components/dashboard/share-panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { receiptQuerySchema } from "@/features/contributions/schemas"
import { publicWeddingUrl } from "@/features/weddings/share"
import { contributePath, coupleNames, publicWeddingPath } from "@/features/weddings/types"
import { formatDateTime } from "@/lib/dates"
import { isEmailConfigured } from "@/lib/email/resend"
import { formatINR } from "@/lib/money"
import { getReceipt, type ContributionStatus, type Receipt } from "@/lib/payments/payment-service"

export type ResultPage = "success" | "pending" | "failed"

/** Which result page a status belongs on. */
export function pageForStatus(status: ContributionStatus): ResultPage {
  if (status === "paid" || status === "partially_refunded" || status === "refunded")
    return "success"
  if (status === "failed") return "failed"
  return "pending"
}

/**
 * Shared body of /checkout/success, /checkout/pending and /checkout/failed. The status always comes
 * from our database; if the URL disagrees (e.g. someone types /checkout/success), the guest is sent to
 * the page matching the real state.
 */
export async function CheckoutResult({
  page,
  searchParams,
}: {
  page: ResultPage
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const query = receiptQuerySchema.safeParse(await searchParams)
  if (!query.success) notFound()
  const receipt = await getReceipt(query.data.contribution, query.data.token)
  if (!receipt) notFound()

  const actual = pageForStatus(receipt.status)
  if (actual !== page) {
    redirect(`/checkout/${actual}?contribution=${receipt.id}&token=${query.data.token}` as Route)
  }

  return <ReceiptView page={page} receipt={receipt} token={query.data.token} />
}

/** The result page for a receipt (pure view; data comes from CheckoutResult). */
export function ReceiptView({
  page,
  receipt,
  token,
}: {
  page: ResultPage
  receipt: Receipt
  token: string
}) {
  if (page === "success") return <Success receipt={receipt} />
  if (page === "failed") return <Failed receipt={receipt} />
  return <Pending receipt={receipt} token={token} />
}

function Details({ receipt }: { receipt: Receipt }) {
  const net = receipt.amount - receipt.refundedAmount
  return (
    <dl className="grid divide-y divide-border rounded-2xl border border-border bg-warm-white px-5 text-left text-sm">
      <div className="flex justify-between gap-4 py-3">
        <dt className="text-muted-foreground">{receipt.itemType === "cash" ? "Dream" : "Gift"}</dt>
        <dd className="text-right font-medium">{receipt.itemTitle}</dd>
      </div>
      <div className="flex justify-between gap-4 py-3">
        <dt className="text-muted-foreground">For</dt>
        <dd className="text-right font-medium">{coupleNames(receipt)}</dd>
      </div>
      <div className="flex justify-between gap-4 py-3">
        <dt className="text-muted-foreground">Your contribution</dt>
        <dd className="text-right font-semibold">
          {formatINR(
            receipt.status === "pending" || receipt.status === "failed" ? receipt.amount : net
          )}
          {receipt.refundedAmount > 0 ? (
            <span className="block text-xs font-normal text-muted-foreground">
              {formatINR(receipt.refundedAmount)} refunded
            </span>
          ) : null}
        </dd>
      </div>
      {receipt.feeAmount > 0 ? (
        <>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted-foreground">Convenience fee</dt>
            <dd className="text-right">{formatINR(receipt.feeAmount)}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-muted-foreground">
              {receipt.status === "paid" ? "Total paid" : "Total"}
            </dt>
            <dd className="text-right font-semibold">{formatINR(receipt.totalAmount)}</dd>
          </div>
        </>
      ) : null}
      {receipt.paidAt ? (
        <div className="flex justify-between gap-4 py-3">
          <dt className="text-muted-foreground">Confirmed</dt>
          <dd className="text-right">{formatDateTime(receipt.paidAt)}</dd>
        </div>
      ) : null}
    </dl>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-xl gap-6 rounded-3xl border border-border bg-card p-6 text-center shadow-soft sm:p-10">
      {children}
    </div>
  )
}

function Success({ receipt }: { receipt: Receipt }) {
  const names = coupleNames(receipt)
  return (
    <Frame>
      <HeartHandshakeIcon className="mx-auto size-10 text-rosewood" aria-hidden="true" />
      <div className="grid gap-3">
        {receipt.isTest ? (
          <Badge variant="test" className="mx-auto">
            Test payment — no money moved
          </Badge>
        ) : null}
        <h1 className="font-editorial text-4xl leading-tight font-medium italic sm:text-5xl">
          Your gift is now part of their story.
        </h1>
        <p className="text-lg text-muted-foreground">
          Thank you for making {names}&rsquo;s dream a little closer.
        </p>
      </div>
      <Details receipt={receipt} />
      {receipt.message ? (
        <blockquote className="font-editorial text-xl leading-snug italic">
          &ldquo;{receipt.message}&rdquo;
        </blockquote>
      ) : null}
      <p className="text-sm text-muted-foreground">
        {isEmailConfigured() ? "A receipt is on its way to your inbox. " : ""}
        {receipt.isAnonymous
          ? `Your name stays private from other guests; ${names} can see it.`
          : `${names} will see your name and message.`}
      </p>
      <Button asChild size="lg">
        <Link href={publicWeddingPath(receipt.weddingSlug)}>Back to their wedding page</Link>
      </Button>
      <div className="grid gap-3 border-t border-border pt-6">
        <p className="text-sm font-medium">Know someone who&rsquo;d love to join in?</p>
        <SharePanel url={publicWeddingUrl(receipt.weddingSlug)} coupleNames={names} from="guest" />
      </div>
    </Frame>
  )
}

function Failed({ receipt }: { receipt: Receipt }) {
  return (
    <Frame>
      <CircleXIcon className="mx-auto size-10 text-destructive" aria-hidden="true" />
      <div className="grid gap-3">
        <h1 className="font-heading text-3xl sm:text-4xl">Your payment didn&rsquo;t go through</h1>
        <p className="text-muted-foreground">
          Nothing was recorded for this contribution. If any amount was deducted, your bank or
          payment app normally returns it within 5–7 working days.
        </p>
      </div>
      <Details receipt={receipt} />
      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link href={contributePath(receipt.itemId)}>Try again</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href={publicWeddingPath(receipt.weddingSlug)}>Back to the wishlist</Link>
        </Button>
      </div>
    </Frame>
  )
}

function Pending({ receipt, token }: { receipt: Receipt; token: string }) {
  const expired = receipt.status === "expired"
  return (
    <Frame>
      <HourglassIcon className="mx-auto size-10 text-rosewood" aria-hidden="true" />
      <div className="grid gap-3">
        <h1 className="font-heading text-3xl sm:text-4xl">
          {expired ? "This checkout has expired" : "Confirming your payment"}
        </h1>
        <p className="text-muted-foreground">
          {expired
            ? "We didn't receive a payment in time, so nothing was recorded. If you were charged, it will be confirmed automatically once your bank tells us."
            : "We're waiting for confirmation from the bank. This usually takes a few seconds — please keep this page open."}
        </p>
      </div>
      <Details receipt={receipt} />
      <PendingStatus
        contributionId={receipt.id}
        token={token}
        expired={expired}
        retryHref={contributePath(receipt.itemId)}
        weddingHref={publicWeddingPath(receipt.weddingSlug)}
      />
    </Frame>
  )
}
