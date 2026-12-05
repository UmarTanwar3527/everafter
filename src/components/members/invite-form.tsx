"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { LoaderCircleIcon, SendIcon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import { CopyLinkField } from "@/components/members/copy-link-field"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/native-select"
import { inviteMemberAction } from "@/features/members/actions"
import {
  INVITATION_VALID_DAYS,
  INVITABLE_ROLES,
  inviteSchema,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  type InviteInput,
  type InviteValues,
} from "@/features/members/schemas"

interface Sent {
  email: string
  url: string
  emailed: boolean
}

/** Owner: invite a partner or editor by email. Shows the link so it can be shared on WhatsApp too. */
export function InviteForm() {
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<InviteInput, unknown, InviteValues>({
    resolver: zodResolver(inviteSchema),
    mode: "onTouched",
    defaultValues: { email: "", role: "partner" },
  })
  const role = useWatch({ control, name: "role" })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSent(null)
    const result = await inviteMemberAction(values)
    if (!result.ok) {
      applyServerFieldErrors(setError, result.error.fields, ["email", "role"])
      setFormError(result.error.message)
      return
    }
    setSent({ email: values.email, url: result.data.url, emailed: result.data.emailed })
    reset({ email: "", role: values.role })
  })

  return (
    <div className="grid gap-5">
      {sent ? (
        <Alert variant="success" title="Invitation created">
          <div className="grid gap-3">
            <p>
              {sent.emailed
                ? `We've emailed ${sent.email} a link to join. You can also share it yourself:`
                : `Share this link with ${sent.email} so they can join:`}
            </p>
            <CopyLinkField url={sent.url} label={`Invitation link for ${sent.email}`} />
            <p className="text-sm">
              It works for {INVITATION_VALID_DAYS} days, and only for someone signed in as{" "}
              {sent.email}.
            </p>
          </div>
        </Alert>
      ) : null}
      {formError ? (
        <Alert id="invite-error" variant="error" title="We couldn't send the invitation">
          {formError}
        </Alert>
      ) : null}
      <form
        onSubmit={onSubmit}
        noValidate
        className="grid gap-5"
        aria-describedby={formError ? "invite-error" : undefined}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField id="invite-email" label="Their email" error={errors.email?.message} required>
            {(field) => (
              <Input
                {...field}
                {...register("email")}
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="name@example.com"
              />
            )}
          </FormField>
          <FormField
            id="invite-role"
            label="What they can do"
            error={errors.role?.message}
            required
          >
            {(field) => (
              <NativeSelect {...field} {...register("role")}>
                {INVITABLE_ROLES.map((value) => (
                  <option key={value} value={value}>
                    {ROLE_LABELS[value]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </FormField>
        </div>
        <p className="text-sm text-muted-foreground">
          {role === "partner" || role === "editor" ? ROLE_DESCRIPTIONS[role] : null}
        </p>
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <LoaderCircleIcon className="animate-spin" aria-hidden="true" />
            ) : (
              <SendIcon aria-hidden="true" />
            )}
            {isSubmitting ? "Sending…" : "Send invitation"}
          </Button>
        </div>
      </form>
    </div>
  )
}
