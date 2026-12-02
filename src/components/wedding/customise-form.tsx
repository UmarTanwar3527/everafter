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
import { Textarea } from "@/components/ui/textarea"
import { saveCustomisationAction } from "@/features/weddings/actions"
import { customiseSchema, type CustomiseInput } from "@/features/weddings/schemas"

const fields = ["title", "welcomeMessage", "coverImage"] as const

/** Step 4 / dashboard "Page design" section: cover photo, title and welcome message. */
export function CustomiseForm({
  mode,
  defaultValues,
  backHref,
  titlePlaceholder,
}: WeddingFormProps<CustomiseInput> & { titlePlaceholder: string }) {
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
  } = useForm<CustomiseInput>({
    resolver: zodResolver(customiseSchema, undefined, { raw: true }),
    mode: "onTouched",
    defaultValues,
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSaved(false)
    const result = await saveCustomisationAction(values)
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
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-6"
      aria-describedby="customise-feedback"
    >
      <FormFeedback id="customise-feedback" error={formError} saved={saved} />

      <Controller
        control={control}
        name="coverImage"
        render={({ field, fieldState }) => (
          <ImageUploadField
            id="coverImage"
            label="Cover photo"
            description="The large photo at the top of your page. Landscape photos work best."
            shape="cover"
            value={field.value}
            onChange={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />

      <FormField
        id="title"
        label="Page title"
        description={`Leave blank to use "${titlePlaceholder}".`}
        error={errors.title?.message}
      >
        {(control) => <Input {...control} {...register("title")} placeholder={titlePlaceholder} />}
      </FormField>

      <FormField
        id="welcomeMessage"
        label="Welcome message"
        description="A short note to your guests, shown under your names (up to 500 characters)."
        error={errors.welcomeMessage?.message}
      >
        {(control) => (
          <Textarea
            {...control}
            {...register("welcomeMessage")}
            rows={3}
            placeholder="Your love and blessings mean the world to us."
          />
        )}
      </FormField>

      <FormActions mode={mode} pending={isSubmitting} backHref={backHref} />
    </form>
  )
}
