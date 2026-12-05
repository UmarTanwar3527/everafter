"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { Route } from "next"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon } from "lucide-react"
import { useForm } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { PasswordInput } from "@/components/auth/password-input"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { registerAction } from "@/features/auth/actions"
import { passwordRules, registerSchema, type RegisterInput } from "@/features/auth/schemas"

const fieldNames = ["fullName", "email", "password", "confirmPassword"] as const

export function RegisterForm() {
  const router = useRouter()
  const [formError, setFormError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    // E.g. a wedding invitation to return to. The server sanitises `next` before it is used.
    const next = new URLSearchParams(window.location.search).get("next") ?? undefined
    const result = await registerAction(values, next)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, fieldNames)
      setFormError(result.error.message)
      return
    }
    if (result.data.redirectTo) {
      // Signed in already (no email confirmation needed): straight into the app.
      router.replace(result.data.redirectTo as Route)
      router.refresh()
      return
    }
    setSentTo(values.email)
  })

  if (sentTo) {
    return (
      <Alert variant="success" title="Check your inbox">
        We&rsquo;ve sent a verification link to{" "}
        <strong className="text-foreground">{sentTo}</strong>. Open it to confirm your email and
        start building your wishlist.{" "}
        <Link
          href="/verify-email"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Didn&rsquo;t get it?
        </Link>
      </Alert>
    )
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-5"
      aria-describedby={formError ? "register-error" : undefined}
    >
      {formError ? (
        <Alert id="register-error" variant="error" title="We couldn't create your account">
          {formError}
        </Alert>
      ) : null}

      <FormField id="fullName" label="Full name" error={errors.fullName?.message} required>
        {(control) => (
          <Input
            {...control}
            {...register("fullName")}
            autoComplete="name"
            placeholder="Priya Sharma"
          />
        )}
      </FormField>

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

      <FormField
        id="password"
        label="Password"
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
        label="Confirm password"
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
        {isSubmitting ? "Creating your account…" : "Create account"}
      </Button>
    </form>
  )
}
