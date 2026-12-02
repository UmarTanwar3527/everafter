import { z } from "zod"

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter your full name")
    .max(120, "Please use 120 characters or fewer"),
})

export type ProfileInput = z.input<typeof profileSchema>
