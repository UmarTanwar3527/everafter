import { categoryImages, type SiteImage } from "@/config/images"

export type CategorySlug = keyof typeof categoryImages

export interface DreamCategory {
  slug: CategorySlug
  name: string
  description: string
  image: SiteImage
  ideas: { title: string; description: string; type: "Cash dream" | "Physical gift" }[]
}

export const dreamCategories: DreamCategory[] = [
  {
    slug: "honeymoon-travel",
    name: "Honeymoon & Travel",
    description: "The first journey as a married couple, funded by everyone who loves you.",
    image: categoryImages["honeymoon-travel"],
    ideas: [
      {
        title: "Island honeymoon",
        description: "An overwater villa, sunsets and absolutely nothing to plan.",
        type: "Cash dream",
      },
      {
        title: "City break abroad",
        description: "Food walks, skylines and late nights in a city you've always wanted to see.",
        type: "Cash dream",
      },
      {
        title: "Kerala backwaters",
        description: "A slow houseboat journey through palm-fringed canals.",
        type: "Cash dream",
      },
      {
        title: "Mountain escape",
        description: "A quiet cottage in the hills for your first winter together.",
        type: "Cash dream",
      },
    ],
  },
  {
    slug: "first-home",
    name: "First Home",
    description: "A down payment, a deposit, the keys to a place that is finally yours.",
    image: categoryImages["first-home"],
    ideas: [
      {
        title: "Home down payment",
        description: "Let family help with the biggest step of all.",
        type: "Cash dream",
      },
      {
        title: "Rental deposit",
        description: "A head start on your first shared address.",
        type: "Cash dream",
      },
      {
        title: "Interior design",
        description: "Turn four walls into a home that feels like both of you.",
        type: "Cash dream",
      },
      {
        title: "Housewarming puja",
        description: "Bless the new home with the people who matter.",
        type: "Cash dream",
      },
    ],
  },
  {
    slug: "experiences",
    name: "Experiences",
    description:
      "Memories over things: adventures, classes and moments you'll talk about for years.",
    image: categoryImages.experiences,
    ideas: [
      {
        title: "Hot-air balloon ride",
        description: "Sunrise over the landscape, champagne optional.",
        type: "Cash dream",
      },
      {
        title: "Cooking class for two",
        description: "Learn a cuisine together and bring it home.",
        type: "Cash dream",
      },
      {
        title: "Concert or theatre nights",
        description: "A year of date nights, paid forward by friends.",
        type: "Cash dream",
      },
      {
        title: "Spa retreat",
        description: "A weekend to rest after months of wedding planning.",
        type: "Cash dream",
      },
    ],
  },
  {
    slug: "home-essentials",
    name: "Home Essentials",
    description:
      "Beautiful, useful things for everyday life — reserved by guests so nothing is duplicated.",
    image: categoryImages["home-essentials"],
    ideas: [
      { title: "Coffee machine", description: "Morning rituals, upgraded.", type: "Physical gift" },
      {
        title: "Cookware set",
        description: "The pans you'll use for the next twenty years.",
        type: "Physical gift",
      },
      {
        title: "Dinnerware for twelve",
        description: "For every festival lunch you'll host.",
        type: "Physical gift",
      },
      {
        title: "Living room furniture",
        description: "A sofa big enough for the whole family — group-funded.",
        type: "Cash dream",
      },
    ],
  },
  {
    slug: "gadgets-lifestyle",
    name: "Gadgets & Lifestyle",
    description:
      "The camera, the speakers, the bikes — the things that make life a little more fun.",
    image: categoryImages["gadgets-lifestyle"],
    ideas: [
      {
        title: "Mirrorless camera",
        description: "To capture everything that comes next.",
        type: "Physical gift",
      },
      {
        title: "Smart television",
        description: "Movie nights, cricket matches and family video calls.",
        type: "Physical gift",
      },
      {
        title: "Couple's first car",
        description: "A big dream made possible by many small contributions.",
        type: "Cash dream",
      },
      {
        title: "Fitness together",
        description: "Bikes, a gym membership or a marathon trip.",
        type: "Cash dream",
      },
    ],
  },
  {
    slug: "special-dreams",
    name: "Special Dreams",
    description:
      "Anything that matters to you — a cause you care about, a family wish, a first anniversary.",
    image: categoryImages["special-dreams"],
    ideas: [
      {
        title: "A cause close to your hearts",
        description: "Ask guests to give towards a charity you love.",
        type: "Cash dream",
      },
      {
        title: "First anniversary trip",
        description: "Plan year one's celebration from day one.",
        type: "Cash dream",
      },
      {
        title: "Parents' pilgrimage",
        description: "Give back to the people who made your wedding possible.",
        type: "Cash dream",
      },
      {
        title: "Further studies",
        description: "Invest in a degree, a course or a new career.",
        type: "Cash dream",
      },
    ],
  },
]
