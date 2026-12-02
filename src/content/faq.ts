/**
 * FAQ copy. Answers describe how the product is designed to work. Anything that depends on
 * commercial or regulatory decisions (fees, payout timelines) is stated as "to be confirmed"
 * rather than promised — update these answers when those decisions are made.
 */
export interface FaqItem {
  question: string
  answer: string
}

export const faqGroups: { title: string; items: FaqItem[] }[] = [
  {
    title: "For couples",
    items: [
      {
        question: "What is EverAfter?",
        answer:
          "EverAfter lets you create a personalised wedding page with a wishlist of dreams and gifts. Guests can contribute any amount towards a bigger dream — like a honeymoon or a first home — or reserve a physical gift so nothing is duplicated.",
      },
      {
        question: "What can I add to my wishlist?",
        answer:
          "Two kinds of items. Cash dreams have a funding target and can receive contributions from many guests. Physical gifts link to a product guests buy from the retailer directly; they reserve it on EverAfter so no one else buys the same thing.",
      },
      {
        question: "Can I control what guests see?",
        answer:
          "Yes. You decide whether contributor names, contribution amounts and guest messages are shown publicly, whether guests may give anonymously, and whether your page can appear in search engines. Your page stays private until you publish it.",
      },
      {
        question: "How will I receive the money?",
        answer:
          "Contributions will be collected through a regulated payment partner and settled to the couple's verified bank account. We will publish exact payout timelines and any verification steps before contributions open.",
      },
      {
        question: "Does EverAfter charge a fee?",
        answer:
          "Pricing will be announced before contributions open. Whatever it is, any fee will be clearly shown to guests before they pay — never hidden.",
      },
    ],
  },
  {
    title: "For guests",
    items: [
      {
        question: "Do I need an account to give a gift?",
        answer:
          "No. Open the couple's link, choose a dream or a gift, add your name and a message, and you're done.",
      },
      {
        question: "How much should I contribute?",
        answer:
          "Whatever feels right. Couples can show suggested amounts — like ₹101, ₹501 or ₹1,001 — and you can also enter your own amount within the limits shown.",
      },
      {
        question: "Can I give anonymously?",
        answer:
          "If the couple allows it, yes. Your name will be hidden from other guests on the wedding page.",
      },
      {
        question: "How does reserving a physical gift work?",
        answer:
          "Reserve the gift on EverAfter, buy it from the linked store, then come back with your private reservation link to mark it as purchased. The purchase itself happens on the retailer's website — EverAfter does not take payment for physical gifts.",
      },
      {
        question: "Is my payment secure?",
        answer:
          "Payments will be handled entirely by our payment partner's secure checkout. EverAfter never sees or stores your card or UPI details, and a gift only counts towards a dream once the payment is verified.",
      },
    ],
  },
]
