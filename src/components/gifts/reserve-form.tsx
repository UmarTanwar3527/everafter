"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { GiftIcon, LoaderCircleIcon } from "lucide-react"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { reserveGiftAction } from "@/features/reservations/actions"
import {
  RESERVATION_HOLD_DAYS,
  RESERVE_FIELDS,
  reserveFormSchema,
  type ReserveFormValues,
} from "@/features/reservations/schemas"

/** Guest form to reserve a physical gift so nobody else buys the same one. */
export function ReserveForm({ itemId, coupleNames }: { itemId: string; coupleNames: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const form = useForm<ReserveFormValues>({
    resolver: zodResolver(reserveFormSchema, undefined, { raw: true }),
    defaultValues: { guestName: "", guestEmail: "", website: "" },
    mode: "onTouched",
  })
  const { errors } = form.formState

  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={form.handleSubmit((values) => {
        setError(null)
        startTransition(async () => {
          const result = await reserveGiftAction({ ...values, itemId })
          if (result.ok) {
            router.push(`${result.data.path}?new=1` as typeof result.data.path)
            return
          }
          applyServerFieldErrors(form.setError, result.error.fields, RESERVE_FIELDS)
          setError(result.error.message)
        })
      })}
    >
      {error ? (
        <Alert variant="error" title="We couldn't reserve this gift">
          {error}
        </Alert>
      ) : null}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="reserve-website">Website</label>
        <input
          id="reserve-website"
          tabIndex={-1}
          autoComplete="off"
          {...form.register("website")}
        />
      </div>
      <FormField id="reserve-name" label="Your name" required error={errors.guestName?.message}>
        {(control) => <Input {...control} {...form.register("guestName")} autoComplete="name" />}
      </FormField>
      <FormField
        id="reserve-email"
        label="Email address"
        required
        description="We'll email you a private link to manage your reservation. Never shown publicly."
        error={errors.guestEmail?.message}
      >
        {(control) => (
          <Input
            {...control}
            {...form.register("guestEmail")}
            type="email"
            autoComplete="email"
            inputMode="email"
          />
        )}
      </FormField>
      <ul className="grid gap-2 rounded-2xl bg-champagne-soft p-4 text-sm leading-relaxed">
        <li>• The gift is held for you for {RESERVATION_HOLD_DAYS} days so nobody else buys it.</li>
        <li>• You buy it from the retailer — EverAfter doesn&rsquo;t take payment for gifts.</li>
        <li>• {coupleNames} will see your name next to the gift.</li>
      </ul>
      <p className="text-xs text-muted-foreground">
        By reserving you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? (
          <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
        ) : (
          <GiftIcon aria-hidden="true" />
        )}
        {pending ? "Reserving…" : "Reserve this gift"}
      </Button>
    </form>
  )
}
