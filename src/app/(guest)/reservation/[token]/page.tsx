import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { GuestFlowSkeleton } from "@/components/contribution/guest-flow-skeleton"
import { ReservationView } from "@/components/gifts/reservation-view"
import { Container } from "@/components/layout/container"
import { getGuestReservation } from "@/features/reservations/service"

export const metadata: Metadata = {
  title: "Your gift reservation",
  robots: { index: false, follow: false },
  // The link itself is the secret: never leak it to the retailer.
  referrer: "no-referrer",
}

export default function ReservationPage({
  params,
  searchParams,
}: PageProps<"/reservation/[token]">) {
  return (
    <Container className="max-w-3xl">
      <Suspense fallback={<GuestFlowSkeleton label="Loading your reservation…" />}>
        <Reservation params={params} searchParams={searchParams} />
      </Suspense>
    </Container>
  )
}

async function Reservation({
  params,
  searchParams,
}: {
  params: PageProps<"/reservation/[token]">["params"]
  searchParams: PageProps<"/reservation/[token]">["searchParams"]
}) {
  const { token } = await params
  const { new: isNew } = await searchParams
  const reservation = await getGuestReservation(token)
  if (!reservation) notFound()
  return <ReservationView reservation={reservation} token={token} isNew={isNew === "1"} />
}
