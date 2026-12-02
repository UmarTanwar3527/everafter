import type { StaticImageData } from "next/image"

import categoryExperiences from "@public/images/categories/experiences.jpg"
import categoryFirstHome from "@public/images/categories/first-home.jpg"
import categoryGadgets from "@public/images/categories/gadgets-lifestyle.jpg"
import categoryHomeEssentials from "@public/images/categories/home-essentials.jpg"
import categoryHoneymoon from "@public/images/categories/honeymoon-travel.jpg"
import categorySpecialDreams from "@public/images/categories/special-dreams.jpg"
import aisleFlorals from "@public/images/marketing/aisle-florals.jpg"
import coupleBouquet from "@public/images/marketing/couple-bouquet.jpg"
import heroHennaHands from "@public/images/marketing/hero-henna-hands.jpg"
import holdingHands from "@public/images/marketing/holding-hands.jpg"
import interiorReadingChair from "@public/images/marketing/interior-reading-chair.jpg"
import mandapCelebration from "@public/images/marketing/mandap-celebration.jpg"
import mrMrsSign from "@public/images/marketing/mr-mrs-sign.jpg"
import ringsBouquet from "@public/images/marketing/rings-bouquet.jpg"
import sampleAnniversaryTrip from "@public/images/samples/anniversary-trip.jpg"
import sampleCoffeeMachine from "@public/images/samples/coffee-machine.jpg"
import sampleDreamVacation from "@public/images/samples/dream-vacation.jpg"
import sampleFirstCar from "@public/images/samples/first-car.jpg"
import sampleFirstHome from "@public/images/samples/first-home.jpg"
import sampleLivingRoom from "@public/images/samples/living-room-furniture.jpg"
import sampleSingapore from "@public/images/samples/singapore-honeymoon.jpg"
import sampleSpa from "@public/images/samples/spa-experience.jpg"

export interface SiteImage {
  src: StaticImageData
  alt: string
}

/**
 * Single registry of marketing photography with descriptive alt text.
 * Interim images (Unsplash License) — see docs/ASSET_CREDITS.md before launch.
 */
export const siteImages = {
  heroHennaHands: {
    src: heroHennaHands,
    alt: "A bride's hennaed hand adorned with gold jewellery resting in the groom's hand during an Indian wedding ceremony",
  },
  ringsBouquet: {
    src: ringsBouquet,
    alt: "A newly married couple's hands with wedding rings resting on a bouquet of peach roses",
  },
  mandapCelebration: {
    src: mandapCelebration,
    alt: "A candlelit Indian wedding mandap decorated with white flowers under a grand chandelier",
  },
  holdingHands: {
    src: holdingHands,
    alt: "A bride and groom holding hands on a sunlit lawn, their shadows joined on the grass",
  },
  coupleBouquet: {
    src: coupleBouquet,
    alt: "A couple standing close together, the bride holding a soft pastel bouquet",
  },
  aisleFlorals: {
    src: aisleFlorals,
    alt: "An outdoor wedding aisle lined with pink and white floral arrangements",
  },
  mrMrsSign: {
    src: mrMrsSign,
    alt: "A wooden 'Mr & Mrs' sign hanging from a tree at a wedding",
  },
  interiorReadingChair: {
    src: interiorReadingChair,
    alt: "A calm, modern living room corner with a mustard armchair and floor lamp",
  },
} satisfies Record<string, SiteImage>

export const categoryImages = {
  "honeymoon-travel": {
    src: categoryHoneymoon,
    alt: "Overwater villas above a turquoise lagoon",
  },
  "first-home": {
    src: categoryFirstHome,
    alt: "A bright, plant-filled living room in a new home",
  },
  experiences: {
    src: categoryExperiences,
    alt: "Colourful hot-air balloons drifting across a clear sky",
  },
  "home-essentials": {
    src: categoryHomeEssentials,
    alt: "A clean, modern kitchen with fresh produce on the counter",
  },
  "gadgets-lifestyle": {
    src: categoryGadgets,
    alt: "A mirrorless camera and lenses on a dark surface",
  },
  "special-dreams": {
    src: categorySpecialDreams,
    alt: "Two wedding rings resting on blush-pink roses",
  },
} satisfies Record<string, SiteImage>

export const sampleImages = {
  singaporeHoneymoon: { src: sampleSingapore, alt: "Singapore's Marina Bay skyline at sunset" },
  firstHome: { src: sampleFirstHome, alt: "A modern white home with a pool and palm trees" },
  coffeeMachine: {
    src: sampleCoffeeMachine,
    alt: "A coffee grinder and brewing station on a kitchen counter",
  },
  livingRoomFurniture: { src: sampleLivingRoom, alt: "A deep green velvet sofa in a minimal room" },
  dreamVacation: {
    src: sampleDreamVacation,
    alt: "A tropical resort pool surrounded by palms and mountains",
  },
  firstCar: { src: sampleFirstCar, alt: "A dark sports car parked under a dramatic sky" },
  anniversaryTrip: {
    src: sampleAnniversaryTrip,
    alt: "Whitewashed houses overlooking the sea in Santorini at dusk",
  },
  spaExperience: {
    src: sampleSpa,
    alt: "Rolled towels, a candle and pink tulips arranged for a spa day",
  },
} satisfies Record<string, SiteImage>
