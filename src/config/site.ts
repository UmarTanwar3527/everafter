import type { Route } from "next"

import { publicEnv } from "@/config/public-env"

export const siteConfig = {
  name: "EverAfter",
  tagline: "Make their dreams part of your blessings.",
  supportingTagline: "Your love story. Their thoughtful gifts. A lifetime of memories.",
  description:
    "EverAfter is a premium wedding wishlist for India. Create a beautiful wedding page, add the dreams and gifts you would love, and let family and friends contribute any amount — together.",
  url: publicEnv.appUrl,
  locale: "en_IN",
  supportEmail: publicEnv.supportEmail,
} as const

export interface NavItem {
  label: string
  href: Route
}

export const mainNav: NavItem[] = [
  { label: "How It Works", href: "/how-it-works" },
  { label: "Explore Inspiration", href: "/inspiration" },
  { label: "About Us", href: "/about" },
]

export const authNav = {
  login: { label: "Login", href: "/login" },
  register: { label: "Create Your Wishlist", href: "/register" },
} satisfies Record<string, NavItem>

export const footerNav: { title: string; items: NavItem[] }[] = [
  {
    title: "EverAfter",
    items: [
      { label: "How It Works", href: "/how-it-works" },
      { label: "Inspiration", href: "/inspiration" },
      { label: "About Us", href: "/about" },
    ],
  },
  {
    title: "Support",
    items: [
      { label: "FAQ", href: "/faq" },
      { label: "Contact", href: "/contact" },
      { label: "Create Your Wishlist", href: "/register" },
    ],
  },
  {
    title: "Legal",
    items: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
    ],
  },
]

export type SocialPlatform = keyof typeof publicEnv.social

/** Social profiles render only when their URL is configured — no placeholder links. */
export const socialLinks = (
  Object.entries(publicEnv.social) as [SocialPlatform, string | undefined][]
)
  .filter((entry): entry is [SocialPlatform, string] => Boolean(entry[1]))
  .map(([platform, href]) => ({ platform, href }))
