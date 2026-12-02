"use client"

import { useState, useTransition } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { LoaderCircleIcon } from "lucide-react"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { Textarea } from "@/components/ui/textarea"
import { submitReportAction } from "@/features/reports/actions"
import {
  REPORT_FIELDS,
  REPORT_REASONS,
  reportSchema,
  type ReportFormValues,
} from "@/features/reports/schemas"

export function ReportForm({ slug }: { slug: string }) {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const form = useForm<ReportFormValues>({
    resolver: zodResolver(reportSchema, undefined, { raw: true }),
    defaultValues: { slug, reason: undefined, description: "", email: "", website: "" },
  })
  const description = useWatch({ control: form.control, name: "description" }) ?? ""
  const { errors } = form.formState

  if (sent) {
    return (
      <Alert variant="success" title="Thank you — we've received your report">
        Our team reviews every report. If you left an email address, we may contact you for more
        details.
      </Alert>
    )
  }

  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={form.handleSubmit((values) => {
        setError(null)
        startTransition(async () => {
          const result = await submitReportAction(values)
          if (result.ok) {
            setSent(true)
            return
          }
          applyServerFieldErrors(form.setError, result.error.fields, REPORT_FIELDS)
          setError(result.error.message)
        })
      })}
    >
      {error ? (
        <Alert variant="error" title="We couldn't send your report">
          {error}
        </Alert>
      ) : null}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="report-website">Website</label>
        <input id="report-website" tabIndex={-1} autoComplete="off" {...form.register("website")} />
      </div>
      <FormField id="report-reason" label="What's wrong?" required error={errors.reason?.message}>
        {(control) => (
          <NativeSelect {...control} {...form.register("reason")} defaultValue="">
            <option value="" disabled>
              Choose a reason
            </option>
            {REPORT_REASONS.map((reason) => (
              <option key={reason.value} value={reason.value}>
                {reason.label}
              </option>
            ))}
          </NativeSelect>
        )}
      </FormField>
      <FormField
        id="report-description"
        label="Tell us more"
        required
        description={`${description.length}/2000`}
        error={errors.description?.message}
      >
        {(control) => (
          <Textarea {...control} {...form.register("description")} rows={5} maxLength={2000} />
        )}
      </FormField>
      <FormField
        id="report-email"
        label="Your email (optional)"
        description="Only our team sees it, in case we need more details."
        error={errors.email?.message}
      >
        {(control) => (
          <Input {...control} {...form.register("email")} type="email" autoComplete="email" />
        )}
      </FormField>
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
        Send report
      </Button>
    </form>
  )
}
