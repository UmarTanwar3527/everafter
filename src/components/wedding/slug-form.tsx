"use client"

import { useEffect, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleCheckIcon, CircleAlertIcon, LoaderCircleIcon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { FormFeedback } from "@/components/forms/form-feedback"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { changeSlugAction, checkSlugAction } from "@/features/weddings/actions"
import { isValidSlug, slugSchema } from "@/features/weddings/slug"

const schema = z.object({ slug: slugSchema })
type Values = z.input<typeof schema>

type Availability = "checking" | "current" | "available" | "taken" | "invalid" | "error"

const messages: Record<Availability, string> = {
  checking: "Checking…",
  current: "This is your current address.",
  available: "Available",
  taken: "Already taken — try adding your wedding year or city.",
  invalid: "Use 3–60 lowercase letters, numbers and single hyphens.",
  error: "We couldn't check right now. You can still try saving.",
}

/** Edit the page address (/w/<slug>) with a live availability check. */
export function SlugForm({
  currentSlug,
  baseUrl,
  isLive,
  disabled = false,
}: {
  currentSlug: string
  /** e.g. "https://everafter.in/w/" */
  baseUrl: string
  isLive: boolean
  disabled?: boolean
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  // Result of the most recent server check, keyed by the slug it was for.
  const [checked, setChecked] = useState<{ slug: string; status: Availability } | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<Values>({
    resolver: zodResolver(schema, undefined, { raw: true }),
    mode: "onChange",
    defaultValues: { slug: currentSlug },
  })
  const slug = (useWatch({ control, name: "slug" }) ?? "").trim().toLowerCase()
  const needsCheck = slug !== currentSlug && isValidSlug(slug)

  const availability: Availability =
    slug === currentSlug
      ? "current"
      : !isValidSlug(slug)
        ? "invalid"
        : checked?.slug === slug
          ? checked.status
          : "checking"

  // Debounced availability check while typing.
  useEffect(() => {
    if (!needsCheck) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const result = await checkSlugAction(slug)
      if (!cancelled) setChecked({ slug, status: result.ok ? result.data.status : "error" })
    }, 450)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [slug, needsCheck])

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSaved(false)
    const result = await changeSlugAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, ["slug"])
      setFormError(result.error.message)
      return
    }
    reset({ slug: result.data.slug })
    setSaved(true)
  })

  const status = messages[availability]
  const good = availability === "available" || availability === "current"

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5" aria-describedby="slug-feedback">
      <FormFeedback
        id="slug-feedback"
        error={formError}
        saved={saved}
        savedMessage="Your page address has been updated."
      />
      <FormField
        id="slug"
        label="Page address"
        error={errors.slug?.message}
        description={
          isLive
            ? "Your page is live: links you've already shared will stop working if you change this."
            : "This is the link you'll share with guests."
        }
      >
        {(control) => (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="shrink-0 text-sm text-muted-foreground">{baseUrl}</span>
            <Input
              {...control}
              {...register("slug")}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={disabled}
              maxLength={60}
            />
          </div>
        )}
      </FormField>

      <p aria-live="polite" className="-mt-2 flex items-center gap-2 text-sm text-muted-foreground">
        {availability === "checking" ? (
          <LoaderCircleIcon className="size-4 animate-spin" aria-hidden="true" />
        ) : good ? (
          <CircleCheckIcon className="size-4 text-success" aria-hidden="true" />
        ) : status ? (
          <CircleAlertIcon className="size-4 text-destructive" aria-hidden="true" />
        ) : null}
        {status}
      </p>

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={
            disabled ||
            isSubmitting ||
            !isDirty ||
            availability === "taken" ||
            availability === "invalid"
          }
        >
          {isSubmitting ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "Saving…" : "Save address"}
        </Button>
      </div>
    </form>
  )
}
