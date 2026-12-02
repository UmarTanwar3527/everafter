# EverAfter — Design System

> Status: **Built (Phase 1), extended in Phase 3** (dashboard and form components). Source of truth for tokens is `src/app/globals.css`; components live in `src/components/ui`.

## 1. Direction

Premium editorial wedding aesthetic — luxury wedding magazine meets minimal lifestyle e-commerce. Warm ivory
surfaces, espresso typography, rosewood accents, generous whitespace, large photography, restrained motion.
Light theme only for the MVP.

## 2. Colour

### Brand palette (PROJECT_BRIEF §5)

| Token       | Hex       | Utility                         | Use                                                           |
| ----------- | --------- | ------------------------------- | ------------------------------------------------------------- |
| Ivory       | `#F8F4EF` | `bg-ivory` / `bg-background`    | Page background                                               |
| Warm White  | `#FFFCF8` | `bg-warm-white` / `bg-card`     | Cards, inputs, raised surfaces                                |
| Champagne   | `#E8D9C9` | `bg-champagne` / `bg-secondary` | Secondary buttons, badges, image placeholders                 |
| Rosewood    | `#9B6B62` | `text-rosewood`, `bg-rosewood`  | Brand accent: progress bars, icons, large italic display text |
| Espresso    | `#40332F` | `text-foreground`               | Headings and body text                                        |
| Muted Brown | `#8B7A70` | `text-muted-brown`              | Decorative only (see contrast)                                |
| Sage        | `#8A9A82` | `bg-sage`                       | Decorative success accents                                    |
| Border      | `#E9E0D7` | `border-border`                 | Dividers, card borders                                        |

### Functional shades added for accessibility

The brief's Rosewood and Muted Brown do not meet WCAG AA (4.5:1) for normal-size text, so slightly deeper shades are
used wherever text or button labels need contrast. The brand colours remain unchanged for decorative and large-text use.

| Token                                 | Hex       | Contrast (measured)                          | Use                                   |
| ------------------------------------- | --------- | -------------------------------------------- | ------------------------------------- |
| `--rosewood-deep` → `primary`         | `#8A5A52` | 5.60:1 with Warm White text; 5.23:1 on Ivory | Primary buttons, links, eyebrows      |
| `--rosewood-deeper` → `primary-hover` | `#7A4E47` | 6.83:1                                       | Primary hover                         |
| `--muted-ink` → `muted-foreground`    | `#6F6058` | 5.50:1 on Ivory                              | Secondary body text                   |
| `--sage-deep` → `success`             | `#5A6B53` | 5.24:1 on Ivory                              | Success text, "fully funded"          |
| `--line-strong` → `input`             | `#998879` | 3.12:1 on Ivory                              | Input borders (WCAG 1.4.11 needs 3:1) |
| `--placeholder`                       | `#7D6D64` | 4.52:1 on Ivory                              | Input placeholders                    |
| `--brick` → `destructive`             | `#A1453B` | 5.99:1 with Warm White                       | Errors, destructive actions           |

For reference, the brief values measure: Rosewood 4.10:1 on Ivory / 4.49:1 under white text; Muted Brown 3.75:1 on Ivory;
Sage 2.73:1. All pages pass an automated axe WCAG 2.1 AA audit (`tests/e2e/accessibility.spec.ts`). Text over photographs
always sits on a dark espresso overlay (≥ 80% opacity behind body copy); axe cannot measure these, so they are checked visually.

## 3. Typography

| Role              | Font                      | Utility                            | Notes                                                           |
| ----------------- | ------------------------- | ---------------------------------- | --------------------------------------------------------------- |
| Headings          | Playfair Display          | `font-heading` (default for h1–h4) | Tight tracking, balanced wrapping                               |
| Body / UI         | Inter                     | `font-sans` (default)              | 16px minimum on inputs (prevents iOS zoom)                      |
| Editorial accents | Cormorant Garamond italic | `font-editorial`                   | Emphasis words in headlines, quotes, numerals, wordmark "After" |

Loaded with `next/font/google` (self-hosted at build, `display: swap`). Section eyebrows use the `eyebrow` utility
(uppercase Inter, 0.2em tracking) with an explicit colour (`text-primary` or `text-champagne`).

## 4. Shape, elevation and spacing

- Radius base `0.75rem`; cards `rounded-2xl`, feature imagery `rounded-[2rem]`, buttons and badges fully rounded.
- Shadows: `shadow-soft` (resting cards) and `shadow-lift` (hover, floating panels, dialogs).
- Sections: `py-20 sm:py-24 lg:py-32`; container `max-w-7xl` with 20/32/48px gutters.
- Breakpoints follow Tailwind defaults; layouts verified at 360px, 768px, 1024px and 1440px.

## 5. Motion

- Hero/page-intro entrance: CSS only (`tw-animate-css`), ≤ 1s, `ease-elegant`.
- Scroll reveal: the `reveal` utility uses CSS scroll-driven animations — zero JavaScript, visible by default where unsupported.
- Everything is disabled under `prefers-reduced-motion`.
- The `motion` library is reserved for interactive moments (e.g. contribution amount selection) in later phases.

## 6. Components

| Component                           | File                              | Notes                                                                                                                                                                                                |
| ----------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button                              | `ui/button.tsx`                   | Variants: `default`, `secondary`, `outline`, `ghost`, `light`, `outline-light`, `destructive`, `link`. Sizes: `sm` (36px), `default` (44px), `lg` (48px), `icon`, `icon-sm`. The only button system. |
| Input / Textarea                    | `ui/input.tsx`, `ui/textarea.tsx` | Share `inputClasses`; `aria-invalid` styling                                                                                                                                                         |
| FormField                           | `ui/form-field.tsx`               | Label + control + description + error; wires `aria-describedby` / `aria-invalid` via render prop                                                                                                     |
| Alert                               | `ui/alert.tsx`                    | `info`, `success`, `warning`, `error` (error uses `role="alert"`)                                                                                                                                    |
| Card                                | `ui/card.tsx`                     | shadcn structure, brand styling                                                                                                                                                                      |
| Badge                               | `ui/badge.tsx`                    | Includes `sample` (marks demo content) and `test` (marks simulated transactions)                                                                                                                     |
| Dialog / Sheet                      | `ui/dialog.tsx`, `ui/sheet.tsx`   | Radix; espresso overlay; sheet powers the mobile menu                                                                                                                                                |
| Accordion                           | `ui/accordion.tsx`                | FAQ                                                                                                                                                                                                  |
| Progress                            | `ui/progress.tsx`                 | Radix (client). Public pages use the server-rendered `FundingProgress` instead                                                                                                                       |
| Wordmark                            | `brand/wordmark.tsx`              | Typographic logo                                                                                                                                                                                     |
| Container / Section / SectionHeader | `layout/`                         | Page rhythm                                                                                                                                                                                          |
| SiteHeader / MobileNav / SiteFooter | `layout/`                         | Sticky header, sheet menu with `aria-current`, config-driven footer                                                                                                                                  |
| FundingProgress                     | `wishlist/funding-progress.tsx`   | Server-rendered `role="progressbar"`, respects privacy (`showAmounts`)                                                                                                                               |
| DreamCard / GiftCard                | `wishlist/`                       | Shared by the marketing demo, the couple's preview and the public page; `action` slot for CTAs; photo placeholder when none; percent-only meter when amounts are private                             |
| DropdownMenu                        | `ui/dropdown-menu.tsx`            | Radix menu for secondary row actions (pause, complete, archive, delete)                                                                                                                              |
| NativeSelect                        | `ui/native-select.tsx`            | Styled native `<select>` (best on mobile keyboards)                                                                                                                                                  |
| ToggleField                         | `ui/toggle-field.tsx`             | Native checkbox with `role="switch"`, drawn as a switch; whole row clickable; named by its label, described by its description                                                                       |
| ImageUploadField                    | `media/image-upload-field.tsx`    | Preview, upload/replace/remove; resizes in the browser; status in a polite live region                                                                                                               |
| AmountChipsField                    | `wishlist/amount-chips-field.tsx` | Suggested amounts as removable chips (avoids comma ambiguity with Indian digit grouping)                                                                                                             |
| ConfirmDialog                       | `dashboard/confirm-dialog.tsx`    | Confirmation for archive, delete and unpublish                                                                                                                                                       |
| Dashboard shell                     | `app/(dashboard)/layout.tsx`      | Sidebar (`w-72`) on `lg+`, sheet menu below; active state streams in without blocking the static shell                                                                                               |
| PageHeader / StatCard / EmptyState  | `dashboard/`                      | Page title block; one database-backed figure (`emphasis` for the headline total); empty state with one next step                                                                                     |
| WeddingPageView                     | `wedding/wedding-page-view.tsx`   | The guest-facing page (hero over a ≥ 55–90 % espresso overlay, story, details, wishlist, closing); also the preview                                                                                  |

## 7. Content rules

- Demo content is always labelled **Sample** and comes only from `src/content/sample-wishlist.ts`.
- No invented testimonials, customer names, statistics or company history.
- Physical gifts always state they are bought from the retailer, not paid through EverAfter.
- Lists that can contain long names use `grid-cols-1` (not a bare `grid`) and `min-w-0` around truncated text, so they never
  overflow a 360 px screen.
- Simulated transactions carry the `test` badge; anonymous contributions are labelled "Anonymous to other guests" for the couple.
- Copy uses British/Indian English and Indian number formatting (₹1,50,000).
