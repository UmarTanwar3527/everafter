import { sampleImages, type SiteImage } from "@/config/images"
import { rupeesToPaise, type Paise } from "@/lib/money"

/**
 * ILLUSTRATIVE SAMPLE CONTENT for marketing pages only.
 * Rahul & Priya are fictional (the couple used throughout PROJECT_BRIEF). Progress figures are
 * invented to demonstrate the experience and are always rendered with a "Sample" label.
 * Never use this module for dashboards or real wedding pages.
 */

interface SampleItemBase {
  id: string
  title: string
  category: string
  description: string
  image: SiteImage
}

export interface SampleCashDream extends SampleItemBase {
  type: "cash"
  target: Paise
  raised: Paise
  contributors: number
}

export interface SamplePhysicalGift extends SampleItemBase {
  type: "physical"
  price: Paise
  status: "available" | "reserved" | "purchased"
}

export type SampleWishlistItem = SampleCashDream | SamplePhysicalGift

export const sampleCouple = {
  names: "Rahul & Priya",
  date: "20 February 2027",
  city: "Jaipur",
} as const

export const sampleWishlist: SampleWishlistItem[] = [
  {
    id: "sample-singapore",
    type: "cash",
    title: "Singapore Honeymoon",
    category: "Honeymoon & Travel",
    description:
      "Hawker-centre dinners, Gardens by the Bay at night and a few lazy days by the pool.",
    image: sampleImages.singaporeHoneymoon,
    target: rupeesToPaise(150_000),
    raised: rupeesToPaise(97_500),
    contributors: 23,
  },
  {
    id: "sample-first-home",
    type: "cash",
    title: "First Home",
    category: "First Home",
    description: "Every rupee brings us closer to the down payment on our first place together.",
    image: sampleImages.firstHome,
    target: rupeesToPaise(500_000),
    raised: rupeesToPaise(185_000),
    contributors: 41,
  },
  {
    id: "sample-coffee",
    type: "physical",
    title: "Coffee Machine",
    category: "Home Essentials",
    description: "For slow Sunday mornings and the friends who drop by unannounced.",
    image: sampleImages.coffeeMachine,
    price: rupeesToPaise(18_999),
    status: "reserved",
  },
  {
    id: "sample-living-room",
    type: "cash",
    title: "Living Room Furniture",
    category: "Home Essentials",
    description: "A sofa big enough for every family get-together.",
    image: sampleImages.livingRoomFurniture,
    target: rupeesToPaise(75_000),
    raised: rupeesToPaise(75_000),
    contributors: 18,
  },
  {
    id: "sample-dream-vacation",
    type: "cash",
    title: "Dream Vacation",
    category: "Honeymoon & Travel",
    description: "A first-anniversary escape somewhere warm, planned from day one.",
    image: sampleImages.dreamVacation,
    target: rupeesToPaise(100_000),
    raised: rupeesToPaise(32_000),
    contributors: 9,
  },
]

/** The group-gifting example from PROJECT_BRIEF §7: a ₹1,50,000 honeymoon funded by 35 people. */
export const groupGiftingExample = {
  title: "Singapore Honeymoon",
  target: rupeesToPaise(150_000),
  contributors: 35,
  sampleAmounts: [
    rupeesToPaise(501),
    rupeesToPaise(1_001),
    rupeesToPaise(2_101),
    rupeesToPaise(5_001),
    rupeesToPaise(11_000),
  ],
} as const
