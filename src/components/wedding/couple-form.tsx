"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { FormActions, type WeddingFormProps } from "@/components/forms/form-actions"
import { FormFeedback } from "@/components/forms/form-feedback"
import { ImageUploadField } from "@/components/media/image-upload-field"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { saveCoupleAction } from "@/features/weddings/actions"
import { coupleSchema, type CoupleInput } from "@/features/weddings/schemas"

const fields = ["partnerOneName", "partnerTwoName", "profileImage"] as const

/** Step 2 / dashboard "Couple" section: partner names and the couple photo. */
export function CoupleForm({ mode, defaultValues, backHref }: WeddingFormProps<CoupleInput>) {
  const router = useRouter()
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CoupleInput>({
    resolver: zodResolver(coupleSchema, undefined, { raw: true }),
    mode: "onTouched",
    defaultValues,
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSaved(false)
    const result = await saveCoupleAction(values)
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
    <form onSubmit={onSubmit} noValidate className="grid gap-6" aria-describedby="couple-feedback">
      <FormFeedback id="couple-feedback" error={formError} saved={saved} />

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          id="partnerOneName"
          label="Your name"
          error={errors.partnerOneName?.message}
          required
        >
          {(control) => (
            <Input
              {...control}
              {...register("partnerOneName")}
              autoComplete="given-name"
              placeholder="Rahul"
            />
          )}
        </FormField>
        <FormField
          id="partnerTwoName"
          label="Your partner's name"
          error={errors.partnerTwoName?.message}
          required
        >
          {(control) => (
            <Input
              {...control}
              {...register("partnerTwoName")}
              autoComplete="off"
              placeholder="Priya"
            />
          )}
        </FormField>
      </div>

      <Controller
        control={control}
        name="profileImage"
        render={({ field, fieldState }) => (
          <ImageUploadField
            id="profileImage"
            label="Couple photo"
            description="Optional. A photo of the two of you, shown at the top of your page."
            shape="square"
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />

      <FormActions mode={mode} pending={isSubmitting} backHref={backHref} />
    </form>
  )
}
