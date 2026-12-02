"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon } from "lucide-react"
import { useForm } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { PasswordInput } from "@/components/auth/password-input"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { resetPasswordAction } from "@/features/auth/actions"
import {
  passwordRules,
  resetPasswordSchema,
  type ResetPasswordInput,
} from "@/features/auth/schemas"

const fieldNames = ["password", "confirmPassword"] as const

export function ResetPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const [done, setDone] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: { password: "", confirmPassword: "" },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    const result = await resetPasswordAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, fieldNames)
      setFormError(result.error.message)
      setExpired(result.error.code === "UNAUTHENTICATED")
      return
    }
    setDone(true)
  })

  if (done) {
    return (
      <Alert variant="success" title="Password updated">
        Your new password is set.{" "}
        <Link href="/" className="font-medium text-primary underline-offset-4 hover:underline">
          Continue to EverAfter
        </Link>
      </Alert>
    )
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-5"
      aria-describedby={formError ? "reset-error" : undefined}
    >
      {formError ? (
        <Alert id="reset-error" variant="error" title="We couldn't update your password">
          {formError}
          {expired ? (
            <>
              {" "}
              <Link
                href="/forgot-password"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Request a new link
              </Link>
            </>
          ) : null}
        </Alert>
      ) : null}

      <FormField
        id="password"
        label="New password"
        description={`At least ${passwordRules.min} characters, with a letter and a number.`}
        error={errors.password?.message}
        required
      >
        {(control) => (
          <PasswordInput {...control} {...register("password")} autoComplete="new-password" />
        )}
      </FormField>

      <FormField
        id="confirmPassword"
        label="Confirm new password"
        error={errors.confirmPassword?.message}
        required
      >
        {(control) => (
          <PasswordInput
            {...control}
            {...register("confirmPassword")}
            autoComplete="new-password"
          />
        )}
      </FormField>

      <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
        {isSubmitting ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? "Saving…" : "Save new password"}
      </Button>
    </form>
  )
}
