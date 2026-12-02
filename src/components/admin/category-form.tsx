"use client"

import { useState, useTransition } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { saveCategoryAction } from "@/features/admin/actions"

interface Category {
  id: string | null
  slug: string
  name: string
  sortOrder: number
  isActive: boolean
}

/** Create a wishlist category (id null) or edit one. The slug is fixed once created. */
export function CategoryForm({ category }: { category: Category }) {
  const [values, setValues] = useState(category)
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const prefix = category.id ?? "new"
  const isNew = category.id === null

  return (
    <form
      className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_6rem_auto_auto]"
      onSubmit={(event) => {
        event.preventDefault()
        setMessage(null)
        startTransition(async () => {
          const result = await saveCategoryAction(values)
          if (!result.ok) {
            setMessage(
              result.error.fields
                ? (Object.values(result.error.fields).flat()[0] ?? result.error.message)
                : result.error.message
            )
            return
          }
          setMessage("Saved")
          if (isNew) setValues(category)
        })
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefix}-name`}>Name</Label>
        <Input
          id={`${prefix}-name`}
          value={values.name}
          maxLength={60}
          required
          onChange={(event) => setValues({ ...values, name: event.target.value })}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefix}-slug`}>Slug</Label>
        <Input
          id={`${prefix}-slug`}
          value={values.slug}
          maxLength={60}
          required
          readOnly={!isNew}
          aria-readonly={!isNew}
          className={!isNew ? "bg-champagne-soft" : undefined}
          onChange={(event) => setValues({ ...values, slug: event.target.value })}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefix}-sort`}>Order</Label>
        <Input
          id={`${prefix}-sort`}
          type="number"
          min={0}
          max={10000}
          value={values.sortOrder}
          onChange={(event) => setValues({ ...values, sortOrder: Number(event.target.value) })}
        />
      </div>
      <label className="flex h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={values.isActive}
          onChange={(event) => setValues({ ...values, isActive: event.target.checked })}
          className="size-4 accent-[var(--primary)]"
        />
        Active
      </label>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {isNew ? "Add" : "Save"}
        </Button>
        <span aria-live="polite" className="text-xs text-muted-foreground">
          {message}
        </span>
      </div>
    </form>
  )
}
