import type { Metadata } from "next"
import { Suspense } from "react"

import { CategoryForm } from "@/components/admin/category-form"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { requireAdminSession } from "@/features/admin/access"
import { listCategories } from "@/features/admin/queries"

export const metadata: Metadata = { title: "Categories" }

export default function AdminCategoriesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Wishlist categories"
        description="Categories couples can choose for their dreams and gifts. Inactive categories are hidden from new items but kept on existing ones."
      />
      <Suspense fallback={<DashboardSkeleton rows={6} />}>
        <Categories />
      </Suspense>
    </>
  )
}

async function Categories() {
  const { role } = await requireAdminSession("/admin/categories")
  const categories = await listCategories()
  const canEdit = role === "admin"

  return (
    <div className="grid gap-6">
      {canEdit ? (
        <Card>
          <CardHeader>
            <CardTitle>Add a category</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryForm
              category={{
                id: null,
                slug: "",
                name: "",
                sortOrder: (categories.at(-1)?.sort_order ?? 0) + 10,
                isActive: true,
              }}
            />
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Categories</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-4">
            {categories.map((category) => (
              <li key={category.id} className="border-b border-border pb-4 last:border-0 last:pb-0">
                {canEdit ? (
                  <CategoryForm
                    category={{
                      id: category.id,
                      slug: category.slug,
                      name: category.name,
                      sortOrder: category.sort_order,
                      isActive: category.is_active,
                    }}
                  />
                ) : (
                  <p>
                    {category.name}{" "}
                    <span className="text-muted-foreground">
                      ({category.slug}
                      {category.is_active ? "" : ", inactive"})
                    </span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
