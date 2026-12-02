import type { Metadata } from "next"
import { Suspense } from "react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { ItemForm } from "@/components/wishlist/item-form"
import { requireWedding } from "@/features/weddings/access"
import { newItemDefaults } from "@/features/wishlist/form-defaults"
import { getCategories } from "@/features/wishlist/queries"

export const metadata: Metadata = { title: "Add to wishlist" }

export default function NewItemPage({ searchParams }: PageProps<"/dashboard/wishlist/new">) {
  return (
    <>
      <PageHeader
        eyebrow="Wishlist"
        title="Add to your wishlist"
        description="Dreams collect contributions from many guests; gifts are reserved by one guest and bought from the shop."
      />
      <Suspense fallback={<DashboardSkeleton rows={4} />}>
        <NewItem searchParams={searchParams} />
      </Suspense>
    </>
  )
}

async function NewItem({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard/wishlist/new">["searchParams"]
}) {
  const { wedding } = await requireWedding("/dashboard/wishlist/new")
  const { type } = await searchParams
  const categories = await getCategories()

  return (
    <Card className="max-w-3xl">
      <CardContent>
        <ItemForm
          defaultValues={newItemDefaults(type === "physical" ? "physical" : "cash", wedding)}
          categories={categories}
          successHref="/dashboard/wishlist"
          cancelHref="/dashboard/wishlist"
        />
      </CardContent>
    </Card>
  )
}
