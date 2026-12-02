"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon } from "lucide-react"
import { useForm } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { resendVerificationAction } from "@/features/auth/actions"
import { emailOnlySchema, type EmailOnlyInput } from "@/features/auth/schemas"

export function ResendVerificationForm() {
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmailOnlyInput>({
    resolver: zodResolver(emailOnlySchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await resendVerificationAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, ["email"] as const)
      setFormError(result.error.message)
      return
    }
    setSent(true)
  })

  if (sent) {
    // Same response whether or not an unverified account exists for this email.
    return (
      <Alert variant="success" title="On its way">
        If an unverified account exists for that email, a new verification link is on its way.
      </Alert>
    )
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-5"
      aria-describedby={formError ? "resend-error" : undefined}
    >
      {formError ? (
        <Alert id="resend-error" variant="error" title="We couldn't resend the link">
          {formError}
        </Alert>
      ) : null}

      <FormField id="email" label="Email" error={errors.email?.message} required>
        {(control) => (
          <Input
            {...control}
            {...register("email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
          />
        )}
      </FormField>

      <Button type="submit" size="lg" variant="outline" disabled={isSubmitting} className="w-full">
        {isSubmitting ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? "Sending…" : "Resend verification email"}
      </Button>
    </form>
  )
}
