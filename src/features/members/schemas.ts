import { z } from "zod"

/**
 * Inviting people to help manage a wedding. Shared by the invite form (instant feedback) and the
 * Server Actions (authoritative validation). The database enforces the same rules.
 */

/** Roles an owner can invite. There is exactly one owner: the person who created the wedding. */
export const INVITABLE_ROLES = ["partner", "editor"] as const
export type InvitableRole = (typeof INVITABLE_ROLES)[number]

/** Days an invitation link stays valid (public.create_wedding_invitation). */
export const INVITATION_VALID_DAYS = 7

/** Members plus open invitations a wedding can hold (public.create_wedding_invitation). */
export const MAX_WEDDING_PEOPLE = 10

export const ROLE_LABELS: Record<"owner" | InvitableRole, string> = {
  owner: "Owner",
  partner: "Partner",
  editor: "Editor",
}

export const ROLE_DESCRIPTIONS: Record<InvitableRole, string> = {
  partner:
    "The other half of the couple: edits everything, publishes the page and changes its address.",
  editor:
    "Edits the page and wishlist (for example family or a planner), but can't publish or change the address.",
}

export const inviteSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Please enter their email address")
    .max(254, "That email address is too long")
    .pipe(z.email("Please enter a valid email address"))
    .transform((value) => value.toLowerCase()),
  role: z.enum(INVITABLE_ROLES, { error: "Please choose what they can do" }),
})

export type InviteInput = z.input<typeof inviteSchema>
export type InviteValues = z.output<typeof inviteSchema>
