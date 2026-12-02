/**
 * Loads Razorpay Checkout (https://checkout.razorpay.com/v1/checkout.js) only when a guest is about to
 * pay, and opens it for an order created on our server. Card/UPI details are entered in Razorpay's own
 * window; EverAfter never sees them.
 */

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js"

export interface RazorpaySuccess {
  razorpay_payment_id: string
  razorpay_order_id: string
  razorpay_signature: string
}

export interface RazorpayFailure {
  error?: { code?: string; description?: string; reason?: string }
}

interface RazorpayOptions {
  key: string
  amount: number
  currency: "INR"
  name: string
  description: string
  order_id: string
  prefill: { name?: string; email?: string }
  notes: Record<string, string>
  theme: { color: string }
  retry: { enabled: boolean; max_count: number }
  handler: (response: RazorpaySuccess) => void
  modal: { ondismiss: () => void; confirm_close: boolean }
}

interface RazorpayInstance {
  open(): void
  on(event: "payment.failed", callback: (response: RazorpayFailure) => void): void
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance
  }
}

let loading: Promise<void> | null = null

export function loadRazorpay(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Not in a browser"))
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => (window.Razorpay ? resolve() : reject(new Error("Checkout unavailable")))
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error("Could not load checkout"))
    }
    document.head.appendChild(script)
  })
  return loading
}

export interface OpenCheckoutInput {
  keyId: string
  orderId: string
  amount: number
  description: string
  prefill: { name: string; email: string }
  contributionId: string
  onSuccess: (response: RazorpaySuccess) => void
  onFailure: (message: string) => void
  onDismiss: () => void
}

export async function openRazorpayCheckout(input: OpenCheckoutInput): Promise<void> {
  await loadRazorpay()
  const Razorpay = window.Razorpay
  if (!Razorpay) throw new Error("Checkout unavailable")
  const checkout = new Razorpay({
    key: input.keyId,
    amount: input.amount,
    currency: "INR",
    name: "EverAfter",
    description: input.description,
    order_id: input.orderId,
    prefill: { name: input.prefill.name, email: input.prefill.email || undefined },
    notes: { contribution_id: input.contributionId },
    theme: { color: "#8a5a52" },
    // Razorpay lets the guest retry with another method inside the same window.
    retry: { enabled: true, max_count: 4 },
    handler: input.onSuccess,
    modal: { ondismiss: input.onDismiss, confirm_close: true },
  })
  checkout.on("payment.failed", (response) => {
    input.onFailure(
      response.error?.description ?? "The payment didn't go through. You can try another method."
    )
  })
  checkout.open()
}
