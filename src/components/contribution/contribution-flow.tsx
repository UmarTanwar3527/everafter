"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { Route } from "next"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { cn } from "cn"
import { ArrowLeftIcon, ArrowRightIcon, LoaderCircleIcon, LockIcon } from "lucide-react"

import { applyServerFieldErrors } from "@/components/auth/form-utils"
import {
  openRazorpayCheckout,
  type RazorpaySuccess,
} from "@/components/contribution/razorpay-checkout"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleField } from "@/components/ui/toggle-field"
import {
  resumeCheckoutAction,
  startContributionAction,
  verifyCheckoutAction,
} from "@/features/contributions/actions"
import {
  CONTRIBUTION_FORM_FIELDS,
  contributionFormSchema,
  GUEST_MESSAGE_MAX,
  type ContributionFormValues,
} from "@/features/contributions/schemas"
import { track } from "@/lib/analytics/client"
import { formatINR, PAISE_PER_RUPEE, type Paise } from "@/lib/money"
import { formatFeePercent, guestFee } from "@/features/contributions/fees"
import type { CheckoutSession } from "@/lib/payments/payment-service"
import { parseRupees } from "@/lib/validation/rupees"

export interface ContributionFlowProps {
  item: { id: string; title: string; itemType: "cash" | "physical" }
  wedding: {
    id: string
    names: string
    allowAnonymous: boolean
    showGuestMessages: boolean
    showContributorNames: boolean
  }
  limits: { min: Paise; max: Paise }
  suggestedAmounts: Paise[]
  mode: "simulated" | "test" | "live"
  /** Guest convenience fee in basis points (250 = 2.5%); 0 = none. The server computes the charge. */
  feeBps: number
}

type Step = "amount" | "details" | "review"

const STEPS: { key: Step; label: string }[] = [
  { key: "amount", label: "Amount" },
  { key: "details", label: "Your details" },
  { key: "review", label: "Review" },
]

function receiptPath(kind: "success" | "pending" | "failed", session: CheckoutSession): Route {
  return `/checkout/${kind}?contribution=${session.contributionId}&token=${session.token}` as Route
}

/**
 * The guest's contribution: choose an amount, add their details and message, review, then pay in
 * Razorpay's secure window (or the local simulator). The server re-validates everything and decides
 * the outcome; this component never treats a browser callback as proof of payment.
 */
export function ContributionFlow({
  item,
  wedding,
  limits,
  suggestedAmounts,
  mode,
  feeBps,
}: ContributionFlowProps) {
  const router = useRouter()
  const [step, setStep] = useState<Step>("amount")
  const [formError, setFormError] = useState<string | null>(null)
  const [paymentNote, setPaymentNote] = useState<string | null>(null)
  const [session, setSession] = useState<CheckoutSession | null>(null)
  const [pending, startTransition] = useTransition()

  const form = useForm<ContributionFormValues>({
    resolver: zodResolver(contributionFormSchema(limits), undefined, { raw: true }),
    defaultValues: {
      amount: "",
      guestName: "",
      guestEmail: "",
      message: "",
      isAnonymous: false,
      website: "",
    },
    mode: "onTouched",
  })
  const { register, setValue, trigger, getValues, formState, setError } = form
  const amountText = useWatch({ control: form.control, name: "amount" })
  const message = useWatch({ control: form.control, name: "message" }) ?? ""
  const isAnonymous = useWatch({ control: form.control, name: "isAnonymous" }) ?? false
  const amountRupees = parseRupees(amountText ?? "")
  const amount = amountRupees === null ? null : amountRupees * PAISE_PER_RUPEE
  const fee = amount === null ? null : guestFee(amount, feeBps)
  const total = amount === null || fee === null ? null : amount + fee
  const feeNote = `This small fee covers secure payment processing and keeps EverAfter running — ${wedding.names} receive your full gift.`
  const chips = suggestedAmounts.filter((value) => value >= limits.min && value <= limits.max)
  const testMode = mode !== "live"

  async function next() {
    setFormError(null)
    if (step === "amount" && (await trigger("amount"))) {
      track("contribution_started", {
        wedding_id: wedding.id,
        item_id: item.id,
        item_type: item.itemType,
      })
      setStep("details")
    } else if (
      step === "details" &&
      (await trigger(["guestName", "guestEmail", "message", "isAnonymous"]))
    ) {
      setStep("review")
    }
  }

  function goTo(target: Step) {
    setFormError(null)
    setPaymentNote(null)
    setStep(target)
  }

  async function verify(active: CheckoutSession, response: RazorpaySuccess) {
    const result = await verifyCheckoutAction({
      contributionId: active.contributionId,
      token: active.token,
      orderId: response.razorpay_order_id,
      paymentId: response.razorpay_payment_id,
      signature: response.razorpay_signature,
    })
    if (
      result.ok &&
      (result.data.status === "paid" || result.data.status === "partially_refunded")
    ) {
      router.push(receiptPath("success", active))
    } else if (result.ok && result.data.status === "failed") {
      router.push(receiptPath("failed", active))
    } else {
      // Not yet confirmed (or verification couldn't reach the provider): the pending page keeps checking.
      router.push(receiptPath("pending", active))
    }
  }

  async function pay(active: CheckoutSession) {
    if (active.checkout.kind === "simulated") {
      router.push(active.checkout.url as Route)
      return
    }
    const checkout = active.checkout
    try {
      await openRazorpayCheckout({
        keyId: checkout.keyId,
        orderId: checkout.orderId,
        amount: checkout.amount,
        description: checkout.description,
        prefill: { name: getValues("guestName"), email: getValues("guestEmail") },
        contributionId: active.contributionId,
        onSuccess: (response) => startTransition(() => verify(active, response)),
        onFailure: (note) => setPaymentNote(note),
        onDismiss: () =>
          setPaymentNote(
            "The payment window was closed before the payment finished. Nothing has been charged — you can try again."
          ),
      })
    } catch {
      setFormError(
        "We couldn't open the secure payment window. Please check your connection and try again."
      )
    }
  }

  function submit() {
    setFormError(null)
    setPaymentNote(null)
    startTransition(async () => {
      // Re-use an open checkout (e.g. the guest closed the window) instead of creating a second one.
      if (session) {
        const resumed = await resumeCheckoutAction({
          contribution: session.contributionId,
          token: session.token,
        })
        if (resumed.ok) {
          await pay({ ...resumed.data, checkout: withPrefill(resumed.data) })
          return
        }
        setSession(null)
      }
      const result = await startContributionAction({ ...getValues(), itemId: item.id })
      if (!result.ok) {
        applyServerFieldErrors(setError, result.error.fields, CONTRIBUTION_FORM_FIELDS)
        if (result.error.fields?.amount) setStep("amount")
        else if (result.error.fields?.isAnonymous) setStep("details")
        setFormError(result.error.fields?.amount?.[0] ?? result.error.message)
        return
      }
      setSession(result.data)
      await pay(result.data)
    })
  }

  function withPrefill(active: CheckoutSession): CheckoutSession["checkout"] {
    if (active.checkout.kind !== "razorpay") return active.checkout
    return {
      ...active.checkout,
      prefill: { name: getValues("guestName"), email: getValues("guestEmail") },
    }
  }

  const stepIndex = STEPS.findIndex((entry) => entry.key === step)
  const visibility = [
    `${wedding.names} will see your name and message`,
    wedding.showGuestMessages ? "your message also appears on their wedding page" : null,
  ]
    .filter(Boolean)
    .join("; ")

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (step === "review") submit()
        else void next()
      }}
      className="grid gap-6"
      aria-describedby={formError ? "contribution-error" : undefined}
    >
      <ol className="grid grid-cols-3 gap-2" aria-label="Progress">
        {STEPS.map((entry, index) => (
          <li
            key={entry.key}
            aria-current={entry.key === step ? "step" : undefined}
            className={cn(
              "border-t-2 pt-2 text-xs font-medium tracking-wide uppercase",
              index <= stepIndex
                ? "border-primary text-foreground"
                : "border-border text-muted-foreground"
            )}
          >
            <span className="sr-only">Step {index + 1}: </span>
            {entry.label}
          </li>
        ))}
      </ol>

      {testMode ? (
        <Alert variant="warning" title="Test mode">
          {mode === "simulated"
            ? "Payments are simulated on this site. Nothing will be charged."
            : "This site uses Razorpay test mode. No real money will be charged."}
        </Alert>
      ) : null}

      {formError ? (
        <Alert id="contribution-error" variant="error" title="Please check and try again">
          {formError}
        </Alert>
      ) : null}

      {/* Honeypot: invisible to people, tempting to bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contribution-website">Website</label>
        <input
          id="contribution-website"
          tabIndex={-1}
          autoComplete="off"
          {...register("website")}
        />
      </div>

      {step === "amount" ? (
        <fieldset className="grid gap-5">
          <legend className="mb-1 font-heading text-2xl">How much would you like to give?</legend>
          {chips.length > 0 ? (
            <div
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
              role="group"
              aria-label="Suggested amounts"
            >
              {chips.map((value) => {
                const selected = amount === value
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setValue("amount", String(value / PAISE_PER_RUPEE), {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                    className={cn(
                      "h-14 rounded-2xl border text-lg font-semibold tabular-nums transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-warm-white hover:border-espresso/30"
                    )}
                  >
                    {formatINR(value)}
                  </button>
                )
              })}
            </div>
          ) : null}
          <FormField
            id="contribution-amount"
            label={chips.length > 0 ? "Or choose your own amount" : "Amount"}
            description={`Between ${formatINR(limits.min)} and ${formatINR(limits.max)}, in whole rupees.`}
            error={formState.errors.amount?.message}
          >
            {(control) => (
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground"
                >
                  ₹
                </span>
                <Input
                  {...control}
                  {...register("amount")}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="e.g. 2,100"
                  className="pl-8 text-lg tabular-nums"
                />
              </div>
            )}
          </FormField>
          {feeBps > 0 ? (
            <p className="text-sm text-muted-foreground" data-testid="fee-note">
              A {formatFeePercent(feeBps)} convenience fee is added at checkout
              {amount !== null && fee !== null && total !== null
                ? ` — you'll pay ${formatINR(total)} (${formatINR(amount)} + ${formatINR(fee)} fee)`
                : ""}
              . {feeNote}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      {step === "details" ? (
        <fieldset className="grid gap-5">
          <legend className="mb-1 font-heading text-2xl">A little about you</legend>
          <FormField
            id="contribution-name"
            label="Your name"
            required
            error={formState.errors.guestName?.message}
          >
            {(control) => <Input {...control} {...register("guestName")} autoComplete="name" />}
          </FormField>
          <FormField
            id="contribution-email"
            label="Email address"
            required
            description="We'll send your receipt here. It's never shown on the wedding page."
            error={formState.errors.guestEmail?.message}
          >
            {(control) => (
              <Input
                {...control}
                {...register("guestEmail")}
                type="email"
                autoComplete="email"
                inputMode="email"
              />
            )}
          </FormField>
          <FormField
            id="contribution-message"
            label="A personal message (optional)"
            description={`${visibility}. ${message.length}/${GUEST_MESSAGE_MAX}`}
            error={formState.errors.message?.message}
          >
            {(control) => (
              <Textarea
                {...control}
                {...register("message")}
                rows={4}
                maxLength={GUEST_MESSAGE_MAX}
                placeholder={`Wishing you both a lifetime of happiness…`}
              />
            )}
          </FormField>
          {wedding.allowAnonymous ? (
            <ToggleField
              id="contribution-anonymous"
              label="Keep my name private from other guests"
              description={`${wedding.names} will still see your name so they can thank you.`}
              {...register("isAnonymous")}
            />
          ) : null}
        </fieldset>
      ) : null}

      {step === "review" ? (
        <section aria-labelledby="review-heading" className="grid gap-5">
          <h2 id="review-heading" className="font-heading text-2xl">
            Review your gift
          </h2>
          <dl className="grid divide-y divide-border rounded-2xl border border-border bg-warm-white px-5">
            <ReviewRow label="For" value={wedding.names} />
            <ReviewRow label={item.itemType === "cash" ? "Dream" : "Gift"} value={item.title} />
            <ReviewRow
              label="From"
              value={`${getValues("guestName")}${isAnonymous ? " (private to other guests)" : ""}`}
            />
            {message.trim() ? <ReviewRow label="Message" value={`“${message.trim()}”`} /> : null}
            <ReviewRow
              label="Your contribution"
              value={amount !== null ? formatINR(amount) : "—"}
            />
            {feeBps > 0 ? (
              <ReviewRow
                label={`Convenience fee (${formatFeePercent(feeBps)})`}
                value={fee !== null ? formatINR(fee) : "—"}
              />
            ) : (
              <ReviewRow label="Fees" value="None added by EverAfter" />
            )}
            <ReviewRow label="Total" value={total !== null ? formatINR(total) : "—"} emphasis />
          </dl>
          {paymentNote ? (
            <Alert variant="warning" title="Payment not completed">
              {paymentNote}
            </Alert>
          ) : null}
          {feeBps > 0 ? <p className="text-sm text-muted-foreground">{feeNote}</p> : null}
          <p className="text-xs leading-relaxed text-muted-foreground">
            You&rsquo;ll pay in Razorpay&rsquo;s secure window — EverAfter never sees your card or
            UPI details. By continuing you agree to our{" "}
            <Link href="/terms" className="underline underline-offset-2">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline underline-offset-2">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      ) : null}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        {step === "amount" ? (
          <span />
        ) : (
          <Button
            type="button"
            variant="ghost"
            onClick={() => goTo(step === "review" ? "details" : "amount")}
            disabled={pending}
          >
            <ArrowLeftIcon aria-hidden="true" />
            Back
          </Button>
        )}
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden="true" /> : null}
          {step === "review" ? (
            <>
              {pending ? null : <LockIcon aria-hidden="true" />}
              {pending
                ? "Opening secure payment…"
                : `Pay ${total !== null ? formatINR(total) : ""} securely`}
            </>
          ) : (
            <>
              Continue
              <ArrowRightIcon aria-hidden="true" />
            </>
          )}
        </Button>
      </div>
    </form>
  )
}

function ReviewRow({
  label,
  value,
  emphasis = false,
}: {
  label: string
  value: string
  emphasis?: boolean
}) {
  return (
    <div className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)] gap-4 py-3.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd
        className={cn("text-right break-words", emphasis ? "text-lg font-semibold" : "font-medium")}
      >
        {value}
      </dd>
    </div>
  )
}
