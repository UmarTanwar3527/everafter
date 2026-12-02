"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { FormActions } from "@/components/forms/form-actions"
import { FormFeedback } from "@/components/forms/form-feedback"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { updateProfileAction } from "@/features/account/actions"
import { profileSchema, type ProfileInput } from "@/features/account/schemas"

/** Settings › Account: name (email is shown read-only; changing it is not offered yet). */
export function AccountForm({
  defaultValues,
  email,
}: {
  defaultValues: ProfileInput
  email: string | null
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema, undefined, { raw: true }),
    mode: "onTouched",
    defaultValues,
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSaved(false)
    const result = await updateProfileAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, ["fullName"])
      setFormError(result.error.message)
      return
    }
    reset(values)
    setSaved(true)
  })

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5" aria-describedby="account-feedback">
      <FormFeedback id="account-feedback" error={formError} saved={saved} />
      <FormField id="fullName" label="Full name" error={errors.fullName?.message} required>
        {(control) => <Input {...control} {...register("fullName")} autoComplete="name" />}
      </FormField>
      <FormField id="email" label="Email" description="The address you sign in with.">
        {(control) => <Input {...control} value={email ?? ""} readOnly disabled />}
      </FormField>
      <FormActions mode="dashboard" pending={isSubmitting} />
    </form>
  )
}
