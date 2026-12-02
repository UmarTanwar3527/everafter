import * as React from "react"
import { cn } from "cn"

interface ToggleFieldProps extends Omit<React.ComponentProps<"input">, "type"> {
  id: string
  label: React.ReactNode
  description?: React.ReactNode
}

/**
 * A labelled on/off setting built on a native checkbox (keyboard, form and screen-reader support for free),
 * drawn as a switch. The whole row is the click target.
 */
const ToggleField = React.forwardRef<HTMLInputElement, ToggleFieldProps>(function ToggleField(
  { id, label, description, className, disabled, ...props },
  ref
) {
  const labelId = `${id}-label`
  const descriptionId = description ? `${id}-description` : undefined
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-start justify-between gap-6 rounded-xl border border-border bg-warm-white px-4 py-3.5 transition-colors hover:border-espresso/25 has-focus-visible:ring-3 has-focus-visible:ring-ring/30",
        disabled && "cursor-not-allowed opacity-60",
        className
      )}
    >
      <span className="grid gap-1">
        <span id={labelId} className="text-sm font-medium text-foreground">
          {label}
        </span>
        {description ? (
          <span id={descriptionId} className="text-sm text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          ref={ref}
          id={id}
          type="checkbox"
          role="switch"
          // Name from the label text only; the description is announced separately.
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          disabled={disabled}
          className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer appearance-none rounded-full outline-none disabled:cursor-not-allowed"
          {...props}
        />
        <span
          aria-hidden="true"
          className="h-6 w-11 rounded-full border border-input bg-champagne-soft transition-colors duration-200 peer-checked:border-primary peer-checked:bg-primary"
        />
        <span
          aria-hidden="true"
          className="absolute top-1 left-1 size-4 rounded-full bg-warm-white shadow-soft transition-transform duration-200 ease-elegant peer-checked:translate-x-5"
        />
      </span>
    </label>
  )
})

export { ToggleField }
