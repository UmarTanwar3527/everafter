import { z } from "zod"

import { guestNameSchema } from "@/features/contributions/schemas"

const guestEmail = z
  .string()
  .trim()
  .min(1, "Please enter your email address")
  .max(254, "That email address is too long")
  .pipe(z.email("Please enter a valid email address"))
  .transform((value) => value.toLowerCase())

export const reserveFormSchema = z.object({
  guestName: guestNameSchema,
  guestEmail,
  /** Honeypot: hidden from people. Must stay empty. */
  website: z.string().max(200).default(""),
})

export const reserveSchema = reserveFormSchema.extend({
  itemId: z.uuid("That gift could not be found"),
})

export type ReserveFormValues = z.input<typeof reserveFormSchema>
export const RESERVE_FIELDS = ["guestName", "guestEmail"] as const

export const GUEST_RESERVATION_ACTIONS = ["confirm_purchase", "cancel", "extend"] as const
export type GuestReservationAction = (typeof GUEST_RESERVATION_ACTIONS)[number]

export const COUPLE_RESERVATION_ACTIONS = ["release", "mark_purchased", "extend"] as const
export type CoupleReservationAction = (typeof COUPLE_RESERVATION_ACTIONS)[number]

export const reservationTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)

/** Days a gift is held for a guest before it becomes available again. */
export const RESERVATION_HOLD_DAYS = 7
