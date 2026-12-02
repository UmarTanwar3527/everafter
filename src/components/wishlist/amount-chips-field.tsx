"use client"

import { useState } from "react"
import { cn } from "cn"
import { PlusIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatINR, PAISE_PER_RUPEE } from "@/lib/money"
import { parseRupees } from "@/lib/validation/rupees"

interface AmountChipsFieldProps {
  id: string
  label: string
  description?: string
  /** Whole-rupee strings, e.g. ["101", "501"]. */
  value: string[]
  onChange: (value: string[]) => void
  error?: string
  max?: number
}

/**
 * Suggested contribution amounts as removable chips. A dedicated input avoids the ambiguity of
 * comma-separated lists with Indian digit grouping ("1,001, 2,001").
 */
export function AmountChipsField({
  id,
  label,
  description,
  value,
  onChange,
  error,
  max = 8,
}: AmountChipsFieldProps) {
  const [draft, setDraft] = useState("")
  const [draftError, setDraftError] = useState<string | null>(null)
  const message = draftError ?? error
  const full = value.length >= max

  function add() {
    const rupees = parseRupees(draft)
    if (rupees === null || rupees < 1) {
      setDraftError("Enter a whole-rupee amount, e.g. 1001")
      return
    }
    const next = String(rupees)
    if (value.includes(next)) {
      setDraftError(`${formatINR(rupees * PAISE_PER_RUPEE)} is already suggested`)
      return
    }
    onChange([...value, next].sort((a, b) => Number(a) - Number(b)))
    setDraft("")
    setDraftError(null)
  }

  const describedBy =
    [description ? `${id}-description` : null, message ? `${id}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined

  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 text-sm font-medium text-foreground">{label}</legend>

      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Suggested amounts">
          {value.map((amount) => {
            const rupees = parseRupees(amount)
            const text = rupees === null ? amount : formatINR(rupees * PAISE_PER_RUPEE)
            return (
              <li key={amount}>
                <span className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-warm-white pr-1 pl-3.5 text-sm font-medium">
                  {text}
                  <button
                    type="button"
                    onClick={() => onChange(value.filter((entry) => entry !== amount))}
                    className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                    aria-label={`Remove ${text}`}
                  >
                    <XIcon className="size-3.5" aria-hidden="true" />
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No suggestions — guests will enter their own amount.
        </p>
      )}

      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">
          Add a suggested amount in rupees
        </label>
        <div className="relative flex-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground"
          >
            ₹
          </span>
          <Input
            id={id}
            inputMode="numeric"
            placeholder={full ? `Up to ${max} amounts` : "e.g. 1001"}
            value={draft}
            disabled={full}
            aria-invalid={message ? true : undefined}
            aria-describedby={describedBy}
            className="pl-8"
            onChange={(event) => {
              setDraft(event.target.value)
              setDraftError(null)
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                add()
              }
            }}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={add}
          disabled={full || draft.trim() === ""}
        >
          <PlusIcon aria-hidden="true" />
          Add
        </Button>
      </div>

      {description ? (
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {message ? (
        <p id={`${id}-error`} role="alert" className={cn("text-sm font-medium text-destructive")}>
          {message}
        </p>
      ) : null}
    </fieldset>
  )
}
