import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Alert } from "@/components/ui/alert"
import { Card, CardContent } from "@/components/ui/card"
import { ItemForm } from "@/components/wishlist/item-form"
import { requireWedding } from "@/features/weddings/access"
import { itemToFormValues } from "@/features/wishlist/form-defaults"
import { getCategories, getDashboardItem } from "@/features/wishlist/queries"
import { STATUS_LABELS } from "@/features/wishlist/types"
import { formatINR } from "@/lib/money"

export const metadata: Metadata = { title: "Edit item" }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function EditItemPage({ params }: PageProps<"/dashboard/wishlist/[id]/edit">) {
  return (
    <Suspense fallback={<DashboardSkeleton rows={4} />}>
      <EditItem params={params} />
    </Suspense>
  )
}

async function EditItem({
  params,
}: {
  params: PageProps<"/dashboard/wishlist/[id]/edit">["params"]
}) {
  const { id } = await params
  const { wedding } = await requireWedding(`/dashboard/wishlist/${id}/edit`)
  if (!UUID.test(id)) notFound()

  const [item, categories] = await Promise.all([getDashboardItem(wedding.id, id), getCategories()])
  // Also covers items of other weddings: RLS never returns them, so they are simply "not found".
  if (!item) notFound()

  return (
    <>
      <PageHeader
        eyebrow={item.itemType === "cash" ? "Cash dream" : "Physical gift"}
        title={`Edit “${item.title}”`}
        description={`Status: ${STATUS_LABELS[item.status]}. Change the status from your wishlist.`}
      />
      {item.hasHistory ? (
        <Alert className="mb-6 max-w-3xl" title="This item already has activity">
          {item.raisedAmount > 0
            ? `${formatINR(item.raisedAmount)} has been contributed so far. `
            : null}
          Your edits apply from now on; past contributions and reservations are kept as they are.
        </Alert>
      ) : null}
      <Card className="max-w-3xl">
        <CardContent>
          <ItemForm
            itemId={item.id}
            defaultValues={itemToFormValues(item)}
            categories={categories}
            successHref="/dashboard/wishlist"
            cancelHref="/dashboard/wishlist"
          />
        </CardContent>
      </Card>
    </>
  )
}
