"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { FormActions, type WeddingFormProps } from "@/components/forms/form-actions"
import { FormFeedback } from "@/components/forms/form-feedback"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { saveDetailsAction } from "@/features/weddings/actions"
import { detailsSchema, type DetailsInput } from "@/features/weddings/schemas"

const fields = ["weddingDate", "city", "venue", "story"] as const

/** Step 3 / dashboard "Wedding details" section. */
export function DetailsForm({ mode, defaultValues, backHref }: WeddingFormProps<DetailsInput>) {
  const router = useRouter()
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<DetailsInput>({
    resolver: zodResolver(detailsSchema, undefined, { raw: true }),
    mode: "onTouched",
    defaultValues,
  })
  const storyLength = useWatch({ control, name: "story" })?.length ?? 0

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSaved(false)
    const result = await saveDetailsAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, fields)
      setFormError(result.error.message)
      return
    }
    if (mode === "onboarding") {
      router.push(result.data.next)
      return
    }
    reset(values)
    setSaved(true)
  })

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6" aria-describedby="details-feedback">
      <FormFeedback id="details-feedback" error={formError} saved={saved} />

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="weddingDate"
          label="Wedding date"
          description="Optional — you can add it later."
          error={errors.weddingDate?.message}
        >
          {(control) => <Input {...control} {...register("weddingDate")} type="date" />}
        </FormField>
        <FormField id="city" label="City" error={errors.city?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("city")}
              autoComplete="address-level2"
              placeholder="Jaipur"
            />
          )}
        </FormField>
      </div>

      <FormField id="venue" label="Venue" error={errors.venue?.message}>
        {(control) => <Input {...control} {...register("venue")} placeholder="Rambagh Gardens" />}
      </FormField>

      <FormField
        id="story"
        label="Your story"
        description={`How you met, or what this day means to you. ${storyLength.toLocaleString("en-IN")} / 2,000 characters.`}
        error={errors.story?.message}
      >
        {(control) => (
          <Textarea
            {...control}
            {...register("story")}
            rows={6}
            placeholder="We met at a friend's Diwali party in Jaipur and haven't stopped talking since…"
          />
        )}
      </FormField>

      <p className="text-sm text-muted-foreground">
        You choose what guests see — date, venue and city can each be hidden in Privacy settings.
      </p>

      <FormActions mode={mode} pending={isSubmitting} backHref={backHref} />
    </form>
  )
}
