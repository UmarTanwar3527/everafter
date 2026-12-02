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
import { forgotPasswordAction } from "@/features/auth/actions"
import { forgotPasswordSchema, type ForgotPasswordInput } from "@/features/auth/schemas"

export function ForgotPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await forgotPasswordAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, ["email"] as const)
      setFormError(result.error.message)
      return
    }
    setSent(true)
  })

  if (sent) {
    // Same message whether or not the account exists, to avoid revealing registered emails.
    return (
      <Alert variant="success" title="Check your inbox">
        If an account exists for that email, you&rsquo;ll receive a link to reset your password
        shortly.
      </Alert>
    )
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-5"
      aria-describedby={formError ? "forgot-error" : undefined}
    >
      {formError ? (
        <Alert id="forgot-error" variant="error" title="We couldn't send a reset link">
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

      <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
        {isSubmitting ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  )
}
