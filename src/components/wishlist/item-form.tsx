"use client"

import { useState } from "react"
import type { Route } from "next"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { cn } from "cn"
import { GiftIcon, LoaderCircleIcon, SparklesIcon } from "lucide-react"
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { FormFeedback } from "@/components/forms/form-feedback"
import { ImageUploadField } from "@/components/media/image-upload-field"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { ToggleField } from "@/components/ui/toggle-field"
import { AmountChipsField } from "@/components/wishlist/amount-chips-field"
import { saveWishlistItemAction } from "@/features/wishlist/actions"
import { ITEM_FORM_FIELDS, itemSchema, type ItemFormValues } from "@/features/wishlist/schemas"
import type { WishlistCategory } from "@/features/wishlist/types"
import { formatINR, PAISE_PER_RUPEE } from "@/lib/money"
import { parseRupees } from "@/lib/validation/rupees"

// The schema is a discriminated union over the flat form state; with `raw: true` the resolver returns the
// untouched form values (the Server Action re-parses them), so this cast only aligns the generic types.
const resolver = zodResolver(itemSchema, undefined, {
  raw: true,
}) as unknown as Resolver<ItemFormValues>

interface ItemFormProps {
  defaultValues: ItemFormValues
  categories: WishlistCategory[]
  /** Present when editing; the item type is then fixed. */
  itemId?: string
  /** Onboarding: saving also unlocks the preview step. */
  onboarding?: boolean
  /** Where to go after saving. */
  successHref: Route
  cancelHref?: Route
  submitLabel?: string
}

function RupeeHint({ value }: { value: string }) {
  const rupees = parseRupees(value)
  if (rupees === null || rupees === 0) return null
  return <>That&rsquo;s {formatINR(rupees * PAISE_PER_RUPEE)}.</>
}

function TypeOption({
  checked,
  onSelect,
  icon: Icon,
  title,
  description,
  value,
}: {
  checked: boolean
  onSelect: () => void
  icon: typeof SparklesIcon
  title: string
  description: string
  value: string
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-4 rounded-2xl border bg-warm-white p-5 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
        checked ? "border-primary shadow-soft" : "border-border hover:border-espresso/25"
      )}
    >
      <input
        type="radio"
        name="itemType"
        value={value}
        checked={checked}
        onChange={onSelect}
        className="sr-only"
      />
      <Icon
        className={cn("mt-0.5 size-6 shrink-0", checked ? "text-primary" : "text-muted-foreground")}
        aria-hidden="true"
      />
      <span className="grid gap-1">
        <span className="font-medium">{title}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
    </label>
  )
}

/** Create or edit a cash dream or a physical gift. */
export function ItemForm({
  defaultValues,
  categories,
  itemId,
  onboarding = false,
  successHref,
  cancelHref,
  submitLabel,
}: ItemFormProps) {
  const router = useRouter()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ItemFormValues>({ resolver, mode: "onTouched", defaultValues })

  const [itemType, allowContributions, targetAmount, productPrice] = useWatch({
    control,
    name: ["itemType", "allowContributions", "targetAmount", "productPrice"],
  })
  const isCash = itemType === "cash"

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await saveWishlistItemAction(values, { itemId, onboarding })
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, ITEM_FORM_FIELDS)
      setFormError(result.error.message)
      return
    }
    router.push(successHref)
  })

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8" aria-describedby="item-feedback">
      <FormFeedback id="item-feedback" error={formError} errorTitle="We couldn't save this item" />

      {itemId ? null : (
        <fieldset className="grid gap-3">
          <legend className="mb-2 text-sm font-medium">What would you like to add?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <TypeOption
              value="cash"
              checked={isCash}
              onSelect={() => {
                setValue("itemType", "cash")
                setValue("allowContributions", true)
              }}
              icon={SparklesIcon}
              title="A cash dream"
              description="A honeymoon, a first home — many guests contribute towards one goal."
            />
            <TypeOption
              value="physical"
              checked={!isCash}
              onSelect={() => {
                setValue("itemType", "physical")
                setValue("allowContributions", false)
              }}
              icon={GiftIcon}
              title="A physical gift"
              description="Something specific a guest buys from a shop and reserves here."
            />
          </div>
        </fieldset>
      )}

      <div className="grid gap-5">
        <FormField id="title" label="Title" error={errors.title?.message} required>
          {(control) => (
            <Input
              {...control}
              {...register("title")}
              placeholder={isCash ? "Singapore honeymoon" : "Coffee machine"}
              maxLength={100}
            />
          )}
        </FormField>

        <FormField
          id="description"
          label="Description"
          description="A line or two about why this matters to you."
          error={errors.description?.message}
        >
          {(control) => <Textarea {...control} {...register("description")} rows={3} />}
        </FormField>

        <FormField id="categoryId" label="Category" error={errors.categoryId?.message}>
          {(control) => (
            <NativeSelect {...control} {...register("categoryId")}>
              <option value="">No category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </FormField>

        <Controller
          control={control}
          name="imageUrl"
          render={({ field, fieldState }) => (
            <ImageUploadField
              id="imageUrl"
              label="Photo"
              description="Optional, but pages with photos feel much more personal."
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      </div>

      {isCash ? (
        <div className="grid gap-5">
          <FormField
            id="targetAmount"
            label="Target amount (₹)"
            description={<RupeeHint value={targetAmount} />}
            error={errors.targetAmount?.message}
            required
          >
            {(control) => (
              <Input
                {...control}
                {...register("targetAmount")}
                inputMode="numeric"
                placeholder="150000"
              />
            )}
          </FormField>
          <ToggleField
            id="allowContributions"
            label="Accept contributions"
            description="Turn off to show this dream without taking contributions for now."
            {...register("allowContributions")}
          />
          <ToggleField
            id="allowOverfunding"
            label="Allow contributions beyond the target"
            description="When off, guests can't give more than what's still needed."
            {...register("allowOverfunding")}
          />
        </div>
      ) : (
        <div className="grid gap-5">
          <FormField
            id="productPrice"
            label="Price (₹)"
            description={<RupeeHint value={productPrice} />}
            error={errors.productPrice?.message}
            required
          >
            {(control) => (
              <Input
                {...control}
                {...register("productPrice")}
                inputMode="numeric"
                placeholder="18999"
              />
            )}
          </FormField>
          <FormField
            id="externalUrl"
            label="Where to buy it"
            description="A link to the product on the retailer's website. Guests buy it there — not through EverAfter."
            error={errors.externalUrl?.message}
          >
            {(control) => (
              <Input
                {...control}
                {...register("externalUrl")}
                type="url"
                inputMode="url"
                placeholder="https://"
              />
            )}
          </FormField>
          <ToggleField
            id="allowReservation"
            label="Let guests reserve this gift"
            description="Once reserved, other guests see it's taken, so you don't receive two."
            {...register("allowReservation")}
          />
          <ToggleField
            id="allowContributionsGift"
            label="Also accept cash contributions towards it"
            description="Guests can chip in together instead of buying it outright."
            {...register("allowContributions")}
          />
        </div>
      )}

      {isCash || allowContributions ? (
        <Controller
          control={control}
          name="suggestedAmounts"
          render={({ field, fieldState }) => (
            <AmountChipsField
              id="suggestedAmounts"
              label="Suggested amounts"
              description="Shown as quick choices; guests can always enter their own amount."
              value={field.value}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      ) : null}

      <ToggleField
        id="isPublic"
        label="Show on my wedding page"
        description="Turn off to keep this item private while you work on it."
        {...register("isPublic")}
      />

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        {cancelHref ? (
          <Button asChild variant="ghost">
            <Link href={cancelHref}>Cancel</Link>
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
          {isSubmitting
            ? "Saving…"
            : (submitLabel ?? (itemId ? "Save changes" : "Add to wishlist"))}
        </Button>
      </div>
    </form>
  )
}
