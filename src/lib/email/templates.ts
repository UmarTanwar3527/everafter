import type { EmailContent } from "@/lib/email/layout"

/**
 * Every transactional email EverAfter sends (PROJECT_BRIEF §18). Inputs are already-formatted plain
 * strings; the layout escapes them. Authentication emails (verification, password reset, email change)
 * are sent by Supabase Auth using the branded templates in supabase/templates/.
 */

const TEST_NOTE =
  "This was a test transaction — no real money was charged. It appears only in test environments."

// --- Accounts -------------------------------------------------------------------------------------

export function welcomeEmail(input: { name: string | null; dashboardUrl: string }): EmailContent {
  const greeting = input.name ? `Welcome, ${input.name}` : "Welcome to EverAfter"
  return {
    subject: "Welcome to EverAfter",
    preheader: "Your wedding wishlist starts here.",
    heading: greeting,
    blocks: [
      {
        kind: "paragraph",
        text: "Your email is confirmed and your account is ready. Create a beautiful wedding page, add the dreams and gifts you'd love, and share it with family and friends.",
      },
      {
        kind: "paragraph",
        text: "It takes about ten minutes, and everything is saved as you go.",
      },
    ],
    cta: { label: "Set up your wedding page", url: input.dashboardUrl },
    footnote: "You're receiving this because you created an EverAfter account.",
  }
}

export function accountStatusEmail(input: {
  name: string | null
  suspended: boolean
  reason: string | null
  supportEmail: string | null
}): EmailContent {
  return input.suspended
    ? {
        subject: "Your EverAfter account has been suspended",
        preheader: "Your account is suspended while we review it.",
        heading: "Your account is suspended",
        blocks: [
          {
            kind: "paragraph",
            text: `${input.name ? `Hello ${input.name}, ` : ""}we've suspended your EverAfter account, so you can't sign in and your wedding page is hidden from guests for now.`,
          },
          ...(input.reason ? [{ kind: "note" as const, text: `Reason: ${input.reason}` }] : []),
          {
            kind: "paragraph",
            text: input.supportEmail
              ? `If you think this is a mistake, reply to this email or write to ${input.supportEmail}.`
              : "If you think this is a mistake, please reply to this email.",
          },
        ],
      }
    : {
        subject: "Your EverAfter account is active again",
        preheader: "You can sign in again.",
        heading: "Welcome back",
        blocks: [
          {
            kind: "paragraph",
            text: "Your account has been restored. You can sign in and manage your wedding page as before.",
          },
        ],
      }
}

// --- Contributions --------------------------------------------------------------------------------

export function contributionReceiptEmail(input: {
  guestName: string
  coupleNames: string
  itemTitle: string
  amount: string
  /** The guest's convenience fee, when one was charged. */
  fee?: string | null
  /** What the guest paid in total (gift + fee). */
  total?: string
  message: string | null
  isAnonymous: boolean
  isTest: boolean
  weddingUrl: string
  receiptUrl: string
}): EmailContent {
  return {
    subject: `Thank you for your gift to ${input.coupleNames}`,
    preheader: `Your ${input.amount} contribution to ${input.itemTitle} is confirmed.`,
    heading: "Your gift is now part of their story",
    blocks: [
      {
        kind: "paragraph",
        text: `Dear ${input.guestName}, thank you for making ${input.coupleNames}'s dream a little closer. Your payment is confirmed.`,
      },
      {
        kind: "details",
        rows: [
          { label: "Dream", value: input.itemTitle },
          { label: "Your contribution", value: input.amount },
          ...(input.fee
            ? [
                { label: "Convenience fee", value: input.fee },
                { label: "Total paid", value: input.total ?? input.amount },
              ]
            : []),
          { label: "For", value: input.coupleNames },
        ],
      },
      ...(input.message
        ? [{ kind: "quote" as const, text: input.message, cite: "Your message" }]
        : []),
      ...(input.isAnonymous
        ? [
            {
              kind: "note" as const,
              text: `Your name is hidden from other guests. ${input.coupleNames} can still see it, so they can thank you.`,
            },
          ]
        : []),
      ...(input.isTest ? [{ kind: "note" as const, text: TEST_NOTE }] : []),
    ],
    cta: { label: "View your receipt", url: input.receiptUrl },
    footnote: `Keep this email as your receipt. You can revisit their wedding page at ${input.weddingUrl}`,
  }
}

export function contributionReceivedEmail(input: {
  recipientName: string | null
  guestLabel: string
  itemTitle: string
  amount: string
  message: string | null
  fullyFunded: boolean
  isTest: boolean
  dashboardUrl: string
}): EmailContent {
  return {
    subject: `${input.guestLabel} contributed to ${input.itemTitle}`,
    preheader: `${input.amount} towards ${input.itemTitle}.`,
    heading: "A new blessing has arrived",
    blocks: [
      {
        kind: "paragraph",
        text: `${input.recipientName ? `${input.recipientName}, ` : ""}${input.guestLabel} just contributed ${input.amount} towards ${input.itemTitle}.`,
      },
      ...(input.message
        ? [{ kind: "quote" as const, text: input.message, cite: input.guestLabel }]
        : []),
      ...(input.fullyFunded
        ? [
            {
              kind: "note" as const,
              text: `${input.itemTitle} is now fully funded. Congratulations!`,
            },
          ]
        : []),
      ...(input.isTest ? [{ kind: "note" as const, text: TEST_NOTE }] : []),
    ],
    cta: { label: "See your contributions", url: input.dashboardUrl },
    footnote: "You're receiving this because you manage this wedding page on EverAfter.",
  }
}

export function paymentFailedEmail(input: {
  guestName: string
  coupleNames: string
  itemTitle: string
  amount: string
  retryUrl: string
}): EmailContent {
  return {
    subject: `Your gift to ${input.coupleNames} didn't go through`,
    preheader: "No contribution was recorded. You can try again any time.",
    heading: "Your payment didn't go through",
    blocks: [
      {
        kind: "paragraph",
        text: `Dear ${input.guestName}, your ${input.amount} contribution to ${input.itemTitle} for ${input.coupleNames} wasn't completed, so nothing was recorded.`,
      },
      {
        kind: "paragraph",
        text: "If any amount was deducted, your bank or payment app normally returns it within 5–7 working days.",
      },
    ],
    cta: { label: "Try again", url: input.retryUrl },
    footnote: "You're receiving this because you started a contribution on EverAfter.",
  }
}

export function refundGuestEmail(input: {
  guestName: string
  coupleNames: string
  itemTitle: string
  refundAmount: string
  isFull: boolean
  isTest: boolean
}): EmailContent {
  return {
    subject: `Refund of ${input.refundAmount} processed`,
    preheader: `Your contribution to ${input.itemTitle} has been ${input.isFull ? "refunded" : "partly refunded"}.`,
    heading: "Your refund is on its way",
    blocks: [
      {
        kind: "paragraph",
        text: `Dear ${input.guestName}, we've refunded ${input.refundAmount} of your contribution to ${input.itemTitle} for ${input.coupleNames}.`,
      },
      {
        kind: "paragraph",
        text: "Refunds usually reach your account within 5–7 working days, depending on your bank.",
      },
      ...(input.isTest ? [{ kind: "note" as const, text: TEST_NOTE }] : []),
    ],
    footnote: "Keep this email for your records.",
  }
}

export function refundCoupleEmail(input: {
  recipientName: string | null
  guestName: string
  itemTitle: string
  refundAmount: string
  dashboardUrl: string
}): EmailContent {
  return {
    subject: `A contribution to ${input.itemTitle} was refunded`,
    preheader: `${input.refundAmount} refunded to ${input.guestName}.`,
    heading: "A contribution was refunded",
    blocks: [
      {
        kind: "paragraph",
        text: `${input.recipientName ? `${input.recipientName}, ` : ""}${input.refundAmount} of ${input.guestName}'s contribution to ${input.itemTitle} has been refunded. Your totals now reflect this.`,
      },
    ],
    cta: { label: "See your contributions", url: input.dashboardUrl },
    footnote: "You're receiving this because you manage this wedding page on EverAfter.",
  }
}

// --- Physical gifts -------------------------------------------------------------------------------

export function reservationConfirmedEmail(input: {
  guestName: string
  coupleNames: string
  giftTitle: string
  price: string
  holdUntil: string
  reservationUrl: string
  storeUrl: string | null
}): EmailContent {
  return {
    subject: `You've reserved ${input.giftTitle} for ${input.coupleNames}`,
    preheader: `It's held for you until ${input.holdUntil}.`,
    heading: "Your gift is reserved",
    blocks: [
      {
        kind: "paragraph",
        text: `Dear ${input.guestName}, ${input.giftTitle} is now reserved for you, so nobody else will buy it. It's held until ${input.holdUntil}.`,
      },
      {
        kind: "details",
        rows: [
          { label: "Gift", value: input.giftTitle },
          { label: "Price", value: input.price },
          { label: "For", value: input.coupleNames },
        ],
      },
      {
        kind: "paragraph",
        text: input.storeUrl
          ? "Buy it from the retailer's website, then use your reservation link to mark it as purchased. Purchases are confirmed by you — EverAfter doesn't process payment for gifts."
          : "Once you've bought it, use your reservation link to mark it as purchased. EverAfter doesn't process payment for gifts.",
      },
      {
        kind: "note",
        text: "Keep this email private: anyone with your reservation link can update this reservation.",
      },
    ],
    cta: { label: "Open your reservation", url: input.reservationUrl },
    footnote: "You're receiving this because you reserved a gift on EverAfter.",
  }
}

export function reservationReminderEmail(input: {
  guestName: string
  coupleNames: string
  giftTitle: string
  holdUntil: string
  reservationUrl: string
}): EmailContent {
  return {
    subject: `Your reservation of ${input.giftTitle} ends soon`,
    preheader: `It's held until ${input.holdUntil}.`,
    heading: "A gentle reminder",
    blocks: [
      {
        kind: "paragraph",
        text: `Dear ${input.guestName}, your reservation of ${input.giftTitle} for ${input.coupleNames} ends on ${input.holdUntil}.`,
      },
      {
        kind: "paragraph",
        text: "If you've already bought it, mark it as purchased. Need a little longer? You can extend the hold from your reservation page. If your plans changed, you can release it so another guest can choose it.",
      },
    ],
    cta: { label: "Open your reservation", url: input.reservationUrl },
    footnote: "You're receiving this because you reserved a gift on EverAfter.",
  }
}

export function giftPurchasedEmail(input: {
  recipientName: string | null
  guestName: string
  giftTitle: string
  dashboardUrl: string
}): EmailContent {
  return {
    subject: `${input.guestName} bought ${input.giftTitle}`,
    preheader: "Confirmed by your guest.",
    heading: "A gift is on its way",
    blocks: [
      {
        kind: "paragraph",
        text: `${input.recipientName ? `${input.recipientName}, ` : ""}${input.guestName} has marked ${input.giftTitle} as purchased.`,
      },
      {
        kind: "note",
        text: "This purchase was confirmed by your guest. EverAfter has no connection to the retailer, so it isn't verified.",
      },
    ],
    cta: { label: "See your gifts", url: input.dashboardUrl },
    footnote: "You're receiving this because you manage this wedding page on EverAfter.",
  }
}

// --- Wedding page ---------------------------------------------------------------------------------

export function weddingPublishedEmail(input: {
  recipientName: string | null
  coupleNames: string
  pageUrl: string
}): EmailContent {
  return {
    subject: "Your wedding page is live",
    preheader: "Share it with family and friends.",
    heading: "Your page is live",
    blocks: [
      {
        kind: "paragraph",
        text: `${input.recipientName ? `Congratulations, ${input.recipientName}! ` : "Congratulations! "}${input.coupleNames}'s wedding page is now live for your guests.`,
      },
      { kind: "details", rows: [{ label: "Your page", value: input.pageUrl }] },
      {
        kind: "paragraph",
        text: "Share the link on WhatsApp or by email. You can update your page, wishlist and privacy settings at any time from your dashboard.",
      },
    ],
    cta: { label: "Open your wedding page", url: input.pageUrl },
    footnote: "You're receiving this because you manage this wedding page on EverAfter.",
  }
}

export function weddingInvitationEmail(input: {
  inviterName: string | null
  coupleNames: string
  role: "partner" | "editor"
  acceptUrl: string
  expiresOn: string
}): EmailContent {
  const who = input.inviterName ?? "Someone"
  const what =
    input.role === "partner"
      ? "as their partner: you'll be able to edit the page and wishlist, publish it and change its address"
      : "as an editor: you'll be able to edit the page and wishlist"
  return {
    subject: `${who} invited you to ${input.coupleNames}'s wedding page`,
    preheader: "Help manage the wedding page and wishlist on EverAfter.",
    heading: "You're invited to help",
    blocks: [
      {
        kind: "paragraph",
        text: `${who} invited you to help manage ${input.coupleNames}'s wedding page on EverAfter ${what}.`,
      },
      {
        kind: "details",
        rows: [
          { label: "Wedding", value: input.coupleNames },
          { label: "Your role", value: input.role === "partner" ? "Partner" : "Editor" },
          { label: "Link valid until", value: input.expiresOn },
        ],
      },
      {
        kind: "paragraph",
        text: "Open the link and sign in, or create a free account, with this email address to accept.",
      },
    ],
    cta: { label: "Accept the invitation", url: input.acceptUrl },
    footnote:
      "You're receiving this because a member of this wedding page invited this email address. If you weren't expecting it, you can ignore this email.",
  }
}

export function weddingStatusEmail(input: {
  recipientName: string | null
  suspended: boolean
  reason: string | null
  supportEmail: string | null
  dashboardUrl: string
}): EmailContent {
  return input.suspended
    ? {
        subject: "Your wedding page has been paused",
        preheader: "Guests can't see your page right now.",
        heading: "Your wedding page is paused",
        blocks: [
          {
            kind: "paragraph",
            text: `${input.recipientName ? `${input.recipientName}, ` : ""}our team has paused your wedding page, so guests can't open it at the moment. Your wishlist and contributions are safe.`,
          },
          ...(input.reason ? [{ kind: "note" as const, text: `Reason: ${input.reason}` }] : []),
          {
            kind: "paragraph",
            text: input.supportEmail
              ? `Please reply to this email or write to ${input.supportEmail} and we'll help.`
              : "Please reply to this email and we'll help.",
          },
        ],
        footnote: "You're receiving this because you manage this wedding page on EverAfter.",
      }
    : {
        subject: "Your wedding page is live again",
        preheader: "Guests can open your page again.",
        heading: "Your page is back",
        blocks: [
          {
            kind: "paragraph",
            text: `${input.recipientName ? `${input.recipientName}, ` : ""}your wedding page has been restored and guests can open it again.`,
          },
        ],
        cta: { label: "Go to your dashboard", url: input.dashboardUrl },
        footnote: "You're receiving this because you manage this wedding page on EverAfter.",
      }
}
