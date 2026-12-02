import "server-only"

import { getServerEnv } from "@/config/env"

/**
 * Resend over its REST API (POST https://api.resend.com/emails). One small function, no SDK.
 * The delivery id doubles as the Idempotency-Key, so a retried request cannot send twice.
 */

export class EmailSendError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retryable: boolean
  ) {
    super(message)
    this.name = "EmailSendError"
  }
}

export function isEmailConfigured(): boolean {
  const env = getServerEnv()
  return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM)
}

export interface OutgoingEmail {
  to: string
  subject: string
  html: string
  text: string
  idempotencyKey: string
  /** Template name, attached as a tag for Resend's dashboard (no personal data). */
  template: string
}

export async function sendEmail(email: OutgoingEmail): Promise<{ id: string }> {
  const env = getServerEnv()
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    throw new EmailSendError("Email is not configured", "not_configured", false)
  }

  let response: Response
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": email.idempotencyKey,
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [email.to],
        subject: email.subject,
        html: email.html,
        text: email.text,
        ...(env.NEXT_PUBLIC_SUPPORT_EMAIL ? { reply_to: env.NEXT_PUBLIC_SUPPORT_EMAIL } : {}),
        tags: [{ name: "template", value: email.template.replace(/[^A-Za-z0-9_-]/g, "_") }],
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    })
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown"
    throw new EmailSendError("Could not reach the email service", `network:${name}`, true)
  }

  const json = (await response.json().catch(() => null)) as {
    id?: unknown
    name?: unknown
    message?: unknown
  } | null
  if (!response.ok || typeof json?.id !== "string") {
    const code = typeof json?.name === "string" ? json.name : String(response.status)
    throw new EmailSendError(
      typeof json?.message === "string" ? json.message.slice(0, 300) : "Email was not accepted",
      code,
      response.status >= 500 || response.status === 429
    )
  }
  return { id: json.id }
}
