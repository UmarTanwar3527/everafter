import { z } from "zod"

export const REPORT_REASONS = [
  { value: "fraud", label: "Fraud or a scam" },
  { value: "impersonation", label: "Pretending to be someone else" },
  { value: "inappropriate", label: "Inappropriate or offensive content" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Something else" },
] as const

export const reportSchema = z.object({
  slug: z.string().trim().min(3).max(60),
  reason: z.enum(["fraud", "impersonation", "inappropriate", "spam", "other"], {
    error: "Please choose a reason",
  }),
  description: z
    .string()
    .trim()
    .min(10, "Please tell us a little more (at least 10 characters)")
    .max(2000, "Please keep it under 2,000 characters"),
  email: z
    .string()
    .trim()
    .max(254)
    .refine(
      (value) => value === "" || z.email().safeParse(value).success,
      "Please enter a valid email address"
    )
    .default(""),
  website: z.string().max(200).default(""),
})

export type ReportFormValues = z.input<typeof reportSchema>
export const REPORT_FIELDS = ["reason", "description", "email"] as const
