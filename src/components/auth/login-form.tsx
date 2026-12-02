"use client"

import { useState } from "react"
import type { Route } from "next"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon } from "lucide-react"
import { useForm } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { PasswordInput } from "@/components/auth/password-input"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { loginAction } from "@/features/auth/actions"
import { loginSchema, type LoginInput } from "@/features/auth/schemas"

const fieldNames = ["email", "password"] as const

export function LoginForm() {
  const router = useRouter()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: { email: "", password: "" },
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    // Read at submit time (not via useSearchParams) so the form stays in the static shell.
    // The server sanitises `next` before it is used.
    const next = new URLSearchParams(window.location.search).get("next") ?? undefined
    const result = await loginAction(values, next)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, fieldNames)
      setFormError(result.error.message)
      return
    }
    // The session cookie is set; navigate and refresh so Server Components see the signed-in user.
    router.replace(result.data.redirectTo as Route)
    router.refresh()
  })

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-5"
      aria-describedby={formError ? "login-error" : undefined}
    >
      {formError ? (
        <Alert id="login-error" variant="error" title="We couldn't sign you in">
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

      <FormField
        id="password"
        label="Password"
        error={errors.password?.message}
        required
        labelAside={
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        }
      >
        {(control) => (
          <PasswordInput {...control} {...register("password")} autoComplete="current-password" />
        )}
      </FormField>

      <Button type="submit" size="lg" disabled={isSubmitting} className="mt-2 w-full">
        {isSubmitting ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  )
}
