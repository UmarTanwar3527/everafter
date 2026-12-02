import { z } from "zod"

/** Shared by client forms (instant feedback) and Server Actions (authoritative validation). */

const email = z
  .string()
  .trim()
  .min(1, "Please enter your email address")
  .max(254, "That email address is too long")
  .pipe(z.email("Please enter a valid email address"))
  .transform((value) => value.toLowerCase())

export const passwordRules = {
  min: 8,
  // bcrypt (used by Supabase Auth) only considers the first 72 bytes.
  max: 72,
} as const

const newPassword = z
  .string()
  .min(passwordRules.min, `Use at least ${passwordRules.min} characters`)
  .max(passwordRules.max, `Use at most ${passwordRules.max} characters`)
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number")

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Please enter your full name")
      .max(120, "Please use 120 characters or fewer"),
    email,
    password: newPassword,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })

export const loginSchema = z.object({
  email,
  password: z
    .string()
    .min(1, "Please enter your password")
    .max(passwordRules.max, "That password is too long"),
})

export const forgotPasswordSchema = z.object({ email })

/** Used by "resend verification email". */
export const emailOnlySchema = z.object({ email })

export const resetPasswordSchema = z
  .object({
    password: newPassword,
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })

export type RegisterInput = z.input<typeof registerSchema>
export type LoginInput = z.input<typeof loginSchema>
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>
export type EmailOnlyInput = z.input<typeof emailOnlySchema>
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>
