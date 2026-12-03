import * as React from "react"
import { cn } from "cn"

import { Label } from "@/components/ui/label"

export interface FieldControlProps {
  id: string
  "aria-invalid"?: true
  "aria-describedby"?: string
  required?: boolean
}

interface FormFieldProps {
  id: string
  label: React.ReactNode
  /** Help text shown under the control. */
  description?: React.ReactNode
  /** Validation message; also marks the control invalid for assistive technology. */
  error?: string
  required?: boolean
  /** Optional content aligned with the label (e.g. a "Forgot password?" link). */
  labelAside?: React.ReactNode
  className?: string
  /** Render prop so the control receives correctly wired accessibility attributes. */
  children: (control: FieldControlProps) => React.ReactNode
}

/**
 * Accessible form field: label, control, description and error, with ids wired via
 * `aria-describedby`/`aria-invalid` so screen readers announce hints and errors.
 */
export function FormField({
  id,
  label,
  description,
  error,
  required,
  labelAside,
  className,
  children,
}: FormFieldProps) {
  const descriptionId = description ? `${id}-description` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ") || undefined

  return (
    <div data-slot="form-field" className={cn("grid content-start gap-2", className)}>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor={id}>
          {label}
          {required ? (
            <span aria-hidden="true" className="text-primary">
              *
            </span>
          ) : null}
        </Label>
        {labelAside}
      </div>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
        required,
      })}
      {description ? (
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
