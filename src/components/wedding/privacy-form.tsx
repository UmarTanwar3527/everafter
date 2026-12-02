"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { FormActions } from "@/components/forms/form-actions"
import { FormFeedback } from "@/components/forms/form-feedback"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { ToggleField } from "@/components/ui/toggle-field"
import { savePrivacyAction } from "@/features/weddings/actions"
import {
  contributionLimitsHelp,
  privacySchema,
  type PrivacyInput,
} from "@/features/weddings/schemas"

const fields = ["minContribution", "maxContribution"] as const

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 grid gap-1">
        <span className="font-heading text-xl">{title}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </legend>
      {children}
    </fieldset>
  )
}

/** Dashboard › Privacy: what guests see, anonymity, search indexing and contribution limits. */
export function PrivacyForm({ defaultValues }: { defaultValues: PrivacyInput }) {
  const [formError, setFormError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PrivacyInput>({
    resolver: zodResolver(privacySchema, undefined, { raw: true }),
    mode: "onTouched",
    defaultValues,
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSaved(false)
    const result = await savePrivacyAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, fields)
      setFormError(result.error.message)
      return
    }
    reset(values)
    setSaved(true)
  })

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-10"
      aria-describedby="privacy-feedback"
    >
      <FormFeedback
        id="privacy-feedback"
        error={formError}
        saved={saved}
        savedMessage="Your privacy settings are saved and apply to your page straight away."
      />

      <Section
        title="Wedding details"
        description="Choose which details appear on your public page."
      >
        <ToggleField id="showDate" label="Show the wedding date" {...register("showDate")} />
        <ToggleField id="showVenue" label="Show the venue" {...register("showVenue")} />
        <ToggleField id="showCity" label="Show the city" {...register("showCity")} />
      </Section>

      <Section
        title="Contributions"
        description="Control what guests can see about each other's gifts. You always see everything in your dashboard."
      >
        <ToggleField
          id="showContributorNames"
          label="Show who contributed"
          description="Guests see contributors' names (never anonymous guests') and how many people gave to each dream."
          {...register("showContributorNames")}
        />
        <ToggleField
          id="showContributionAmounts"
          label="Show amounts raised"
          description="When off, guests see only the percentage funded — never rupee totals."
          {...register("showContributionAmounts")}
        />
        <ToggleField
          id="showGuestMessages"
          label="Show guests' messages publicly"
          description="When off, messages are shared with you only."
          {...register("showGuestMessages")}
        />
        <ToggleField
          id="allowAnonymous"
          label="Let guests contribute anonymously"
          description="Anonymous guests' names are hidden from other guests; you can still see who gave so you can thank them."
          {...register("allowAnonymous")}
        />
      </Section>

      <Section
        title="Contribution limits"
        description={`The smallest and largest single contribution a guest can make. ${contributionLimitsHelp}`}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id="minContribution"
            label="Minimum (₹)"
            error={errors.minContribution?.message}
            required
          >
            {(control) => (
              <Input {...control} {...register("minContribution")} inputMode="numeric" />
            )}
          </FormField>
          <FormField
            id="maxContribution"
            label="Maximum (₹)"
            error={errors.maxContribution?.message}
            required
          >
            {(control) => (
              <Input {...control} {...register("maxContribution")} inputMode="numeric" />
            )}
          </FormField>
        </div>
      </Section>

      <Section
        title="Search engines"
        description="Your page is hidden from Google and other search engines unless you choose otherwise. Anyone with the link can still open it once it's published."
      >
        <ToggleField
          id="allowSearchIndexing"
          label="Allow search engines to list my page"
          {...register("allowSearchIndexing")}
        />
      </Section>

      <FormActions mode="dashboard" pending={isSubmitting} submitLabel="Save privacy settings" />
    </form>
  )
}
