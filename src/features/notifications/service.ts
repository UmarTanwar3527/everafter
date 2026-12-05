import "server-only"

import { publicEnv } from "@/config/public-env"
import { coupleNames } from "@/features/weddings/types"
import { formatShortDate } from "@/lib/dates"
import { renderEmailHtml, renderEmailText, type EmailContent } from "@/lib/email/layout"
import { isEmailConfigured, sendEmail, EmailSendError } from "@/lib/email/resend"
import * as templates from "@/lib/email/templates"
import { formatINR } from "@/lib/money"
import { deriveGuestToken } from "@/lib/security/tokens"
import { createSupabaseAdminClient } from "@/lib/supabase/admin"
import { sqlNullable } from "@/lib/supabase/rpc"

/**
 * Central notification service (PROJECT_BRIEF §18). Each function loads what it needs with the
 * server-only client, then sends emails through a de-duplicated delivery log (one email per template
 * and key, however many times the triggering event arrives) and adds in-app notifications for the
 * couple. Nothing here throws to the caller: callers run these after the response (lib/background.ts),
 * and an email failure never affects a committed payment or reservation.
 */

type Db = ReturnType<typeof createSupabaseAdminClient>

const appUrl = (path: string) => new URL(path, publicEnv.appUrl).toString()

type DeliveryOutcome = "sent" | "skipped" | "failed" | "duplicate"

async function deliver(
  db: Db,
  input: {
    template: string
    dedupeKey: string
    to: string
    weddingId?: string | null
    content: EmailContent
  }
): Promise<DeliveryOutcome> {
  const claim = await db.rpc("claim_email_delivery", {
    p_template: input.template,
    p_dedupe_key: input.dedupeKey,
    p_recipient: input.to,
    p_wedding_id: sqlNullable(input.weddingId),
  })
  if (claim.error) {
    console.error("[notifications] could not claim delivery", { code: claim.error.code })
    return "failed"
  }
  const deliveryId = claim.data
  if (!deliveryId) return "duplicate"

  const finish = (
    status: "sent" | "failed" | "skipped",
    messageId: string | null,
    error: string | null
  ) =>
    db.rpc("finish_email_delivery", {
      p_id: deliveryId,
      p_status: status,
      p_message_id: sqlNullable(messageId),
      p_error: sqlNullable(error),
    })

  if (!isEmailConfigured()) {
    await finish("skipped", null, "Email is not configured (RESEND_API_KEY / EMAIL_FROM)")
    return "skipped"
  }

  try {
    const result = await sendEmail({
      to: input.to,
      subject: input.content.subject,
      html: renderEmailHtml(input.content, publicEnv.appUrl),
      text: renderEmailText(input.content, publicEnv.appUrl),
      idempotencyKey: deliveryId,
      template: input.template,
    })
    await finish("sent", result.id, null)
    return "sent"
  } catch (error) {
    const code = error instanceof EmailSendError ? error.code : "unknown"
    console.error("[notifications] email failed", { template: input.template, code })
    await finish("failed", null, error instanceof Error ? error.message : "Unknown error")
    return "failed"
  }
}

interface Member {
  userId: string
  email: string | null
  firstName: string | null
}

async function weddingMembers(db: Db, weddingId: string): Promise<Member[]> {
  const { data, error } = await db
    .from("wedding_members")
    .select("user_id, profiles(email, full_name, status)")
    .eq("wedding_id", weddingId)
  if (error) throw new Error(`load members (${error.code})`)
  return (data ?? [])
    .filter((row) => row.profiles?.status === "active")
    .map((row) => ({
      userId: row.user_id,
      email: row.profiles?.email ?? null,
      firstName: row.profiles?.full_name?.split(/\s+/)[0] ?? null,
    }))
}

async function notifyMembersInApp(
  db: Db,
  weddingId: string,
  members: Member[],
  notification: { type: string; title: string; body: string | null; dedupeKey: string }
): Promise<void> {
  if (members.length === 0) return
  // Idempotent: the same event never creates the same notification twice (retries, duplicate webhooks).
  const { error } = await db.from("notifications").upsert(
    members.map((member) => ({
      wedding_id: weddingId,
      recipient_id: member.userId,
      type: notification.type,
      title: notification.title.slice(0, 160),
      body: notification.body?.slice(0, 2000) ?? null,
      dedupe_key: notification.dedupeKey,
    })),
    { onConflict: "recipient_id,dedupe_key", ignoreDuplicates: true }
  )
  if (error) console.error("[notifications] in-app insert failed", { code: error.code })
}

async function emailMembers(
  db: Db,
  weddingId: string,
  members: Member[],
  template: string,
  dedupeKey: string,
  build: (member: Member) => EmailContent
): Promise<void> {
  await Promise.all(
    members
      .filter((member): member is Member & { email: string } => Boolean(member.email))
      .map((member) =>
        deliver(db, {
          template,
          dedupeKey: `${dedupeKey}:member:${member.userId}`,
          to: member.email,
          weddingId,
          content: build(member),
        })
      )
  )
}

// --- Contributions --------------------------------------------------------------------------------

async function loadContribution(db: Db, contributionId: string) {
  const { data, error } = await db
    .from("contributions")
    .select(
      "id, guest_name, guest_email, amount, fee_amount, refunded_amount, message, is_anonymous, is_test, wishlist_item_id, wedding_id, wishlist_items(title, item_type, target_amount, product_price), weddings(slug, partner_one_name, partner_two_name)"
    )
    .eq("id", contributionId)
    .maybeSingle()
  if (error) throw new Error(`load contribution (${error.code})`)
  if (!data?.wishlist_items || !data.weddings) return null
  return data
}

export function receiptUrl(contributionId: string): string {
  const token = deriveGuestToken("contribution", contributionId)
  return appUrl(`/checkout/success?contribution=${contributionId}&token=${token}`)
}

/** A verified payment: thank the guest, tell the couple. */
export async function notifyContributionPaid(contributionId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const contribution = await loadContribution(db, contributionId)
  if (!contribution?.wishlist_items || !contribution.weddings) return
  const item = contribution.wishlist_items
  const wedding = contribution.weddings
  const names = coupleNames({
    partnerOneName: wedding.partner_one_name,
    partnerTwoName: wedding.partner_two_name,
  })
  const amount = formatINR(Number(contribution.amount))

  const { data: verified } = await db
    .from("contributions")
    .select("amount, refunded_amount")
    .eq("wishlist_item_id", contribution.wishlist_item_id)
    .in("status", ["paid", "partially_refunded"])
  const raised = (verified ?? []).reduce(
    (sum, row) => sum + Number(row.amount) - Number(row.refunded_amount),
    0
  )
  const target = Number(item.target_amount ?? item.product_price ?? 0)
  const fullyFunded = target > 0 && raised >= target

  const guestLabel = contribution.is_anonymous
    ? `${contribution.guest_name} (anonymous to other guests)`
    : contribution.guest_name

  const members = await weddingMembers(db, contribution.wedding_id)
  await Promise.all([
    deliver(db, {
      template: "contribution-receipt",
      dedupeKey: `contribution:${contributionId}`,
      to: contribution.guest_email,
      weddingId: contribution.wedding_id,
      content: templates.contributionReceiptEmail({
        guestName: contribution.guest_name,
        coupleNames: names,
        itemTitle: item.title,
        amount,
        fee:
          Number(contribution.fee_amount) > 0 ? formatINR(Number(contribution.fee_amount)) : null,
        total: formatINR(Number(contribution.amount) + Number(contribution.fee_amount)),
        message: contribution.message,
        isAnonymous: contribution.is_anonymous,
        isTest: contribution.is_test,
        weddingUrl: appUrl(`/w/${wedding.slug}`),
        receiptUrl: receiptUrl(contributionId),
      }),
    }),
    notifyMembersInApp(db, contribution.wedding_id, members, {
      type: "contribution_received",
      dedupeKey: `contribution:${contributionId}`,
      title: `${guestLabel} contributed ${amount}`,
      body: `Towards ${item.title}.${contribution.message ? ` “${contribution.message}”` : ""}${fullyFunded ? ` ${item.title} is now fully funded!` : ""}`,
    }),
    emailMembers(
      db,
      contribution.wedding_id,
      members,
      "contribution-received",
      `contribution:${contributionId}`,
      (member) =>
        templates.contributionReceivedEmail({
          recipientName: member.firstName,
          guestLabel,
          itemTitle: item.title,
          amount,
          message: contribution.message,
          fullyFunded,
          isTest: contribution.is_test,
          dashboardUrl: appUrl("/dashboard/contributions"),
        })
    ),
  ])
}

/** A checkout that ended in failure (sent by the scheduled job, so quick retries don't trigger it). */
export async function notifyContributionFailed(contributionId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const contribution = await loadContribution(db, contributionId)
  if (!contribution?.wishlist_items || !contribution.weddings) return
  await deliver(db, {
    template: "payment-failed",
    dedupeKey: `contribution:${contributionId}`,
    to: contribution.guest_email,
    weddingId: contribution.wedding_id,
    content: templates.paymentFailedEmail({
      guestName: contribution.guest_name,
      coupleNames: coupleNames({
        partnerOneName: contribution.weddings.partner_one_name,
        partnerTwoName: contribution.weddings.partner_two_name,
      }),
      itemTitle: contribution.wishlist_items.title,
      amount: formatINR(Number(contribution.amount)),
      retryUrl: appUrl(`/contribute/${contribution.wishlist_item_id}`),
    }),
  })
}

export async function notifyRefundProcessed(
  contributionId: string,
  refundId: string,
  refundAmount: number
): Promise<void> {
  const db = createSupabaseAdminClient()
  const contribution = await loadContribution(db, contributionId)
  if (!contribution?.wishlist_items || !contribution.weddings) return
  const amount = formatINR(refundAmount)
  // The couple only ever sees the gift; a refund beyond it is the guest's fee coming back.
  const giftRefund = formatINR(Math.min(refundAmount, Number(contribution.amount)))
  const names = coupleNames({
    partnerOneName: contribution.weddings.partner_one_name,
    partnerTwoName: contribution.weddings.partner_two_name,
  })
  const members = await weddingMembers(db, contribution.wedding_id)
  await Promise.all([
    deliver(db, {
      template: "refund-guest",
      dedupeKey: `refund:${refundId}`,
      to: contribution.guest_email,
      weddingId: contribution.wedding_id,
      content: templates.refundGuestEmail({
        guestName: contribution.guest_name,
        coupleNames: names,
        itemTitle: contribution.wishlist_items.title,
        refundAmount: amount,
        isFull: Number(contribution.refunded_amount) >= Number(contribution.amount),
        isTest: contribution.is_test,
      }),
    }),
    notifyMembersInApp(db, contribution.wedding_id, members, {
      type: "contribution_refunded",
      dedupeKey: `refund:${refundId}`,
      title: `${giftRefund} refunded to ${contribution.guest_name}`,
      body: `From their contribution to ${contribution.wishlist_items.title}.`,
    }),
    emailMembers(
      db,
      contribution.wedding_id,
      members,
      "refund-couple",
      `refund:${refundId}`,
      (member) =>
        templates.refundCoupleEmail({
          recipientName: member.firstName,
          guestName: contribution.guest_name,
          itemTitle: contribution.wishlist_items?.title ?? "your dream",
          refundAmount: giftRefund,
          dashboardUrl: appUrl("/dashboard/contributions"),
        })
    ),
  ])
}

// --- Gift reservations ----------------------------------------------------------------------------

async function loadReservation(db: Db, reservationId: string) {
  const { data, error } = await db
    .from("gift_reservations")
    .select(
      "id, guest_name, guest_email, status, expires_at, wedding_id, wishlist_items(title, product_price, external_url), weddings(slug, partner_one_name, partner_two_name)"
    )
    .eq("id", reservationId)
    .maybeSingle()
  if (error) throw new Error(`load reservation (${error.code})`)
  if (!data?.wishlist_items || !data.weddings) return null
  return data
}

export function reservationUrl(reservationId: string): string {
  return appUrl(`/reservation/${deriveGuestToken("reservation", reservationId)}`)
}

export async function notifyGiftReserved(reservationId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const reservation = await loadReservation(db, reservationId)
  if (!reservation?.wishlist_items || !reservation.weddings) return
  const gift = reservation.wishlist_items
  const members = await weddingMembers(db, reservation.wedding_id)
  await Promise.all([
    deliver(db, {
      template: "reservation-confirmed",
      dedupeKey: `reservation:${reservationId}`,
      to: reservation.guest_email,
      weddingId: reservation.wedding_id,
      content: templates.reservationConfirmedEmail({
        guestName: reservation.guest_name,
        coupleNames: coupleNames({
          partnerOneName: reservation.weddings.partner_one_name,
          partnerTwoName: reservation.weddings.partner_two_name,
        }),
        giftTitle: gift.title,
        price: gift.product_price ? formatINR(Number(gift.product_price)) : "—",
        holdUntil: formatShortDate(reservation.expires_at),
        reservationUrl: reservationUrl(reservationId),
        storeUrl: gift.external_url,
      }),
    }),
    notifyMembersInApp(db, reservation.wedding_id, members, {
      type: "gift_reserved",
      dedupeKey: `reservation:${reservationId}:reserved`,
      title: `${gift.title} was reserved`,
      body: `${reservation.guest_name} reserved it until ${formatShortDate(reservation.expires_at)}.`,
    }),
  ])
}

export async function notifyGiftPurchased(reservationId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const reservation = await loadReservation(db, reservationId)
  if (!reservation?.wishlist_items || !reservation.weddings) return
  const gift = reservation.wishlist_items
  const members = await weddingMembers(db, reservation.wedding_id)
  await Promise.all([
    notifyMembersInApp(db, reservation.wedding_id, members, {
      type: "gift_purchased",
      dedupeKey: `reservation:${reservationId}:purchased`,
      title: `${reservation.guest_name} bought ${gift.title}`,
      body: "Confirmed by your guest (not verified by EverAfter).",
    }),
    emailMembers(
      db,
      reservation.wedding_id,
      members,
      "gift-purchased",
      `reservation:${reservationId}`,
      (member) =>
        templates.giftPurchasedEmail({
          recipientName: member.firstName,
          guestName: reservation.guest_name,
          giftTitle: gift.title,
          dashboardUrl: appUrl("/dashboard/gifts"),
        })
    ),
  ])
}

/** Scheduled: reminds guests whose holds end within 48 hours. Returns how many were reminded. */
export async function sendReservationReminders(): Promise<number> {
  const db = createSupabaseAdminClient()
  const { data, error } = await db.rpc("get_reservations_due_reminder", {
    p_within_hours: 48,
    p_limit: 100,
  })
  if (error) throw new Error(`load reminders (${error.code})`)
  let sent = 0
  for (const row of data ?? []) {
    const outcome = await deliver(db, {
      template: "reservation-reminder",
      dedupeKey: `reservation:${row.id}:${row.expires_at}`,
      to: row.guest_email,
      content: templates.reservationReminderEmail({
        guestName: row.guest_name,
        coupleNames: `${row.partner_one_name} & ${row.partner_two_name}`,
        giftTitle: row.item_title,
        holdUntil: formatShortDate(row.expires_at),
        reservationUrl: reservationUrl(row.id),
      }),
    })
    // Delivered, skipped (email off) or already sent: don't keep retrying this hold.
    if (outcome !== "failed") {
      await db.rpc("mark_reservation_reminded", { p_reservation_id: row.id })
      if (outcome === "sent") sent += 1
    }
  }
  return sent
}

// --- Accounts and wedding pages -------------------------------------------------------------------

export async function notifyWelcome(userId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const { data } = await db
    .from("profiles")
    .select("email, full_name")
    .eq("id", userId)
    .maybeSingle()
  if (!data?.email) return
  await deliver(db, {
    template: "welcome",
    dedupeKey: `user:${userId}`,
    to: data.email,
    content: templates.welcomeEmail({
      name: data.full_name?.split(/\s+/)[0] ?? null,
      dashboardUrl: appUrl("/dashboard"),
    }),
  })
}

export async function notifyWeddingPublished(weddingId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const { data: wedding } = await db
    .from("weddings")
    .select("slug, partner_one_name, partner_two_name, published_at")
    .eq("id", weddingId)
    .maybeSingle()
  if (!wedding) return
  const members = await weddingMembers(db, weddingId)
  const pageUrl = appUrl(`/w/${wedding.slug}`)
  const names = coupleNames({
    partnerOneName: wedding.partner_one_name,
    partnerTwoName: wedding.partner_two_name,
  })
  await Promise.all([
    notifyMembersInApp(db, weddingId, members, {
      type: "wedding_published",
      dedupeKey: `wedding:${weddingId}:published:${wedding.published_at ?? "first"}`,
      title: "Your wedding page is live",
      body: `Guests can now open ${pageUrl}`,
    }),
    // One "page is live" email per publication (re-publishing later sends a new one).
    emailMembers(
      db,
      weddingId,
      members,
      "wedding-published",
      `wedding:${weddingId}:${wedding.published_at ?? "first"}`,
      (member) =>
        templates.weddingPublishedEmail({
          recipientName: member.firstName,
          coupleNames: names,
          pageUrl,
        })
    ),
  ])
}

export async function notifyWeddingSuspension(
  weddingId: string,
  suspended: boolean,
  reason: string | null
): Promise<void> {
  const db = createSupabaseAdminClient()
  const members = await weddingMembers(db, weddingId)
  const stamp = new Date().toISOString()
  await Promise.all([
    notifyMembersInApp(db, weddingId, members, {
      type: suspended ? "wedding_suspended" : "wedding_restored",
      dedupeKey: `wedding:${weddingId}:${suspended ? "suspended" : "restored"}:${stamp}`,
      title: suspended
        ? "Your wedding page was paused by EverAfter"
        : "Your wedding page is live again",
      body: suspended && reason ? `Reason: ${reason}` : null,
    }),
    emailMembers(
      db,
      weddingId,
      members,
      suspended ? "wedding-suspended" : "wedding-restored",
      `wedding:${weddingId}:${stamp}`,
      (member) =>
        templates.weddingStatusEmail({
          recipientName: member.firstName,
          suspended,
          reason,
          supportEmail: publicEnv.supportEmail ?? null,
          dashboardUrl: appUrl("/dashboard"),
        })
    ),
  ])
}

export async function notifyAccountSuspension(
  userId: string,
  suspended: boolean,
  reason: string | null
): Promise<void> {
  const db = createSupabaseAdminClient()
  const { data } = await db
    .from("profiles")
    .select("email, full_name")
    .eq("id", userId)
    .maybeSingle()
  if (!data?.email) return
  await deliver(db, {
    template: suspended ? "account-suspended" : "account-restored",
    dedupeKey: `user:${userId}:${new Date().toISOString()}`,
    to: data.email,
    content: templates.accountStatusEmail({
      name: data.full_name?.split(/\s+/)[0] ?? null,
      suspended,
      reason,
      supportEmail: publicEnv.supportEmail ?? null,
    }),
  })
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
/** Delivery keys written by notifyAccountSuspension and notifyWeddingSuspension (via emailMembers). */
const ACCOUNT_STATUS_KEY = new RegExp(`^user:(${UUID}):.+$`)
const WEDDING_STATUS_KEY = new RegExp(`^wedding:(${UUID}):.+:member:(${UUID})$`)

const STATUS_TEMPLATES: ReadonlySet<string> = new Set([
  "account-suspended",
  "account-restored",
  "wedding-suspended",
  "wedding-restored",
])

/**
 * Retries one failed suspension or restoration email with its original delivery key, but only while
 * the account or page is still in that state: an out-of-date "suspended" email is never sent after
 * the suspension was lifted (and vice versa).
 */
async function retryStatusEmail(db: Db, template: string, dedupeKey: string): Promise<void> {
  const suspended = template.endsWith("-suspended")
  const supportEmail = publicEnv.supportEmail ?? null

  if (template.startsWith("account-")) {
    const match = ACCOUNT_STATUS_KEY.exec(dedupeKey)
    if (!match) return
    const { data } = await db
      .from("profiles")
      .select("email, full_name, status, suspension_reason")
      .eq("id", match[1])
      .maybeSingle()
    if (!data?.email || (data.status === "suspended") !== suspended) return
    await deliver(db, {
      template,
      dedupeKey,
      to: data.email,
      content: templates.accountStatusEmail({
        name: data.full_name?.split(/\s+/)[0] ?? null,
        suspended,
        reason: suspended ? (data.suspension_reason ?? null) : null,
        supportEmail,
      }),
    })
    return
  }

  const match = WEDDING_STATUS_KEY.exec(dedupeKey)
  if (!match) return
  const [, weddingId, userId] = match
  const { data: wedding } = await db
    .from("weddings")
    .select("suspended_at, suspension_reason")
    .eq("id", weddingId)
    .maybeSingle()
  if (!wedding || Boolean(wedding.suspended_at) !== suspended) return
  const member = (await weddingMembers(db, weddingId)).find((item) => item.userId === userId)
  if (!member?.email) return
  await deliver(db, {
    template,
    dedupeKey,
    to: member.email,
    weddingId,
    content: templates.weddingStatusEmail({
      recipientName: member.firstName,
      suspended,
      reason: suspended ? (wedding.suspension_reason ?? null) : null,
      supportEmail,
      dashboardUrl: appUrl("/dashboard"),
    }),
  })
}

// --- Wedding team ---------------------------------------------------------------------------------

/** Emails the invitee their link. Skipped once the invitation is accepted, cancelled or expired. */
export async function notifyWeddingInvitation(invitationId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const { data } = await db
    .from("wedding_invitations")
    .select(
      "wedding_id, email, role, status, expires_at, inviter:profiles!wedding_invitations_invited_by_fkey(full_name), weddings(partner_one_name, partner_two_name)"
    )
    .eq("id", invitationId)
    .maybeSingle()
  if (!data?.weddings || data.status !== "pending") return
  if (new Date(data.expires_at).getTime() <= Date.now()) return
  if (data.role !== "partner" && data.role !== "editor") return
  await deliver(db, {
    template: "wedding-invitation",
    dedupeKey: `invitation:${invitationId}`,
    to: data.email,
    weddingId: data.wedding_id,
    content: templates.weddingInvitationEmail({
      inviterName: data.inviter?.full_name?.split(/\s+/)[0] ?? null,
      coupleNames: coupleNames({
        partnerOneName: data.weddings.partner_one_name,
        partnerTwoName: data.weddings.partner_two_name,
      }),
      role: data.role,
      acceptUrl: appUrl(`/invite/${deriveGuestToken("invitation", invitationId)}`),
      expiresOn: formatShortDate(data.expires_at),
    }),
  })
}

/** Tells the wedding's other members (in the app) that someone accepted an invitation. */
export async function notifyInvitationAccepted(invitationId: string): Promise<void> {
  const db = createSupabaseAdminClient()
  const { data } = await db
    .from("wedding_invitations")
    .select(
      "wedding_id, role, accepted_by, member:profiles!wedding_invitations_accepted_by_fkey(full_name, email)"
    )
    .eq("id", invitationId)
    .maybeSingle()
  if (!data?.accepted_by) return
  const acceptedBy = data.accepted_by
  const others = (await weddingMembers(db, data.wedding_id)).filter(
    (member) => member.userId !== acceptedBy
  )
  const name = data.member?.full_name?.trim() || data.member?.email || "Someone"
  await notifyMembersInApp(db, data.wedding_id, others, {
    type: "member_joined",
    dedupeKey: `invitation:${invitationId}:accepted`,
    title: `${name} joined your wedding page`,
    body:
      data.role === "partner"
        ? "They can now edit, publish and share the page as your partner."
        : "They can now edit the page and wishlist as an editor.",
  })
}

// --- Scheduled follow-ups ---------------------------------------------------------------------------

/**
 * Emails guests whose checkout ended in failure at least 30 minutes ago (so a quick successful retry
 * doesn't produce a "failed" email). One email per contribution, ever.
 */
export async function notifyStaleFailures(): Promise<number> {
  const db = createSupabaseAdminClient()
  const now = Date.now()
  const { data, error } = await db
    .from("contributions")
    .select("id")
    .eq("status", "failed")
    .lt("updated_at", new Date(now - 30 * 60 * 1000).toISOString())
    .gt("updated_at", new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString())
    .limit(100)
  if (error) throw new Error(`load failed contributions (${error.code})`)
  for (const row of data ?? []) await notifyContributionFailed(row.id)
  return data?.length ?? 0
}

/**
 * Retries emails that failed (provider outage, rate limit) by re-running the notification that sent
 * them. Safe because both email deliveries and in-app notifications are de-duplicated.
 */
export async function retryFailedEmails(): Promise<number> {
  const db = createSupabaseAdminClient()
  const { data, error } = await db
    .from("email_deliveries")
    .select("template, dedupe_key")
    .eq("status", "failed")
    .lt("attempts", 5)
    .gt("created_at", new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())
    .limit(50)
  if (error) throw new Error(`load failed emails (${error.code})`)

  const seen = new Set<string>()
  for (const row of data ?? []) {
    // Status emails are retried one delivery at a time (each member's email has its own key).
    if (STATUS_TEMPLATES.has(row.template)) {
      const key = `${row.template}:${row.dedupe_key}`
      if (seen.has(key)) continue
      seen.add(key)
      await retryStatusEmail(db, row.template, row.dedupe_key)
      continue
    }
    const [kind, id] = row.dedupe_key.split(":")
    const key = `${row.template}:${kind}:${id}`
    if (!id || seen.has(key)) continue
    seen.add(key)
    switch (row.template) {
      case "contribution-receipt":
      case "contribution-received":
        await notifyContributionPaid(id)
        break
      case "payment-failed":
        await notifyContributionFailed(id)
        break
      case "reservation-confirmed":
        await notifyGiftReserved(id)
        break
      case "gift-purchased":
        await notifyGiftPurchased(id)
        break
      case "welcome":
        await notifyWelcome(id)
        break
      case "wedding-published":
        await notifyWeddingPublished(id)
        break
      case "wedding-invitation":
        await notifyWeddingInvitation(id)
        break
      case "refund-guest":
      case "refund-couple": {
        const { data: refund } = await db
          .from("refunds")
          .select("id, amount, payments(contribution_id)")
          .eq("id", id)
          .maybeSingle()
        if (refund?.payments)
          await notifyRefundProcessed(
            refund.payments.contribution_id,
            refund.id,
            Number(refund.amount)
          )
        break
      }
      default:
        // Reminders retry through their own job.
        break
    }
  }
  return seen.size
}
