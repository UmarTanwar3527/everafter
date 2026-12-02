# EVERAFTER — MASTER PROJECT BRIEF
## Complete Product Specification, Architecture & Autonomous Development Instructions

**Project:** EverAfter  
**Product:** Premium Wedding Wishlist & Group Gifting Platform  
**Launch Market:** India  
**Currency:** INR (₹)  
**Platform:** Responsive Web Application  
**Status:** MVP Development  
**Primary Objective:** Build a production-quality, fully functional website MVP.

---

# 1. YOUR ROLE AND RESPONSIBILITIES

Act as a senior product engineering team responsible for designing, developing, testing and preparing EverAfter for production.

You must operate as:

- Senior Software Architect
- Product Manager
- Premium UI/UX Designer
- Senior Next.js Developer
- Supabase/PostgreSQL Engineer
- Payment Integration Engineer
- Security Engineer
- QA Engineer
- DevOps Engineer

You are responsible for the complete implementation, not just code suggestions or static UI prototypes.

## Autonomous development instructions

1. First inspect the existing project directory and understand the current environment.
2. If an existing project is present, inspect it before modifying anything.
3. Do not overwrite existing user work without understanding it.
4. If the project is empty, initialise the application.
5. Create a detailed implementation roadmap.
6. Create project documentation before major implementation.
7. Implement one development phase at a time.
8. Run the application and verify your work after every major phase.
9. Fix errors before proceeding.
10. Maintain a working application throughout development.

Do not stop after creating the homepage.

Do not create buttons that do nothing.

Do not use hardcoded dashboard metrics as if they were real data.

Do not simulate successful payments in production code.

Do not leave important functionality as TODO comments.

If an external integration requires credentials or provider approval, implement its integration architecture, document the missing configuration and continue with other features.

You have permission to make reasonable technical decisions independently. Ask me questions only when a decision genuinely blocks development or requires my approval.

---

# 2. PRODUCT VISION

## What is EverAfter?

EverAfter is a premium digital wedding gifting platform.

Traditionally, when a couple gets married, their friends and relatives give wedding gifts.

However, guests often don't know what the couple actually wants or needs.

EverAfter changes this experience.

The couple creates a personalised wedding wishlist containing their dreams, experiences and physical gifts.

Guests can contribute whatever amount they can afford towards a dream or purchase a physical gift for the couple.

### Example

A couple creates the following wishlist:

| Dream | Target |
|---|---:|
| Singapore honeymoon | ₹1,50,000 |
| First home down payment | ₹5,00,000 |
| Premium coffee machine | ₹18,999 |
| Dream furniture | ₹75,000 |
| Couple's first car | ₹8,00,000 |

Their guests can contribute ₹101, ₹501, ₹1,001, ₹5,001 or any permitted custom amount.

Multiple people can contribute towards one dream.

The couple can track contributions and see how their friends and family help make their dreams come true.

## Core brand message

**EverAfter — Make their dreams part of your blessings.**

Supporting tagline:

"Your love story. Their thoughtful gifts. A lifetime of memories."

## Core product principles

1. Emotional gifting instead of traditional gift guessing.
2. Flexible contributions.
3. Group gifting towards expensive dreams.
4. Physical gifts alongside monetary contributions.
5. Simple guest experience without mandatory registration.
6. Premium and personalised wedding pages.
7. Transparent and secure payment handling.
8. Privacy and trust.

---

# 3. TARGET USERS

## A. Couples

People getting married who want to create and share a wedding wishlist.

They should be able to:

- Create accounts.
- Set up their wedding profile.
- Upload wedding photographs.
- Add their wedding date and venue.
- Add dreams and gift items.
- Set funding targets.
- Receive contributions.
- Track gift reservations.
- Share their wedding page.
- Manage privacy settings.

## B. Wedding guests

Friends, family members and relatives who want to give meaningful gifts.

They should be able to:

- Open a wedding link.
- Browse the couple's wishlist.
- Contribute towards a dream.
- Choose custom contribution amounts.
- Purchase physical gifts.
- Reserve gifts.
- Send personal messages.
- Contribute anonymously.

Guests must not be forced to register.

## C. Platform administrators

Administrators manage the overall platform.

They should be able to:

- View platform statistics.
- Manage users.
- Manage wedding pages.
- Review reported content.
- View payment records.
- Monitor gift reservations.
- Review payment issues.
- Manage wishlist categories.
- Suspend abusive accounts.

---

# 4. TECHNOLOGY STACK

Use the following technology stack.

| Layer | Technology |
|---|---|
| Framework | Next.js App Router |
| Language | TypeScript |
| Runtime | Node.js LTS |
| Styling | Tailwind CSS |
| UI components | shadcn/ui |
| Icons | Lucide React |
| Animation | Framer Motion |
| Forms | React Hook Form |
| Validation | Zod |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Storage | Supabase Storage |
| Realtime | Supabase Realtime where useful |
| Payment | Razorpay, subject to merchant approval |
| Email | Resend |
| Deployment | Vercel |
| Analytics | PostHog |
| Error monitoring | Sentry |

Use current stable, mutually compatible versions when starting the project.

Avoid unnecessary dependencies.

Use server components by default. Use client components only when interactivity requires them.

Use Server Actions or Route Handlers appropriately. Payment webhooks must be implemented as server-side Route Handlers.

---

# 5. BRAND IDENTITY AND DESIGN SYSTEM

The website must feel like a premium wedding/lifestyle brand.

It must not look like a generic SaaS dashboard or a typical payment gateway.

## Brand name

EverAfter

Create a sophisticated wordmark using elegant typography.

Do not spend excessive development time on a complex logo. Use a clean typographic logo initially.

## Design direction

Premium editorial wedding aesthetic.

Inspiration:

- Luxury wedding magazines.
- Modern editorial websites.
- Premium lifestyle brands.
- High-end wedding invitations.
- Minimal luxury e-commerce websites.

## Colour palette

Use CSS variables and a consistent design token system.

| Token | Hex |
|---|---|
| Ivory | #F8F4EF |
| Warm White | #FFFCF8 |
| Champagne | #E8D9C9 |
| Rosewood | #9B6B62 |
| Espresso | #40332F |
| Muted Brown | #8B7A70 |
| Sage | #8A9A82 |
| Border | #E9E0D7 |

Use rosewood for primary actions and espresso for important typography.

Avoid excessive gold gradients, neon colours and generic purple AI-style gradients.

## Typography

Use:

- Playfair Display for main headings.
- Inter for body text.
- Cormorant Garamond for selected editorial accents.

Use next/font where appropriate.

## UI principles

- Generous whitespace.
- Large wedding photography.
- Elegant serif headings.
- Subtle shadows.
- Soft rounded corners.
- Beautiful imagery.
- Consistent spacing.
- Responsive layouts.
- Smooth but restrained animations.
- Accessible colour contrast.
- Clear form feedback.

Avoid:

- Overcrowded layouts.
- Excessive gradients.
- Excessive glassmorphism.
- Generic dashboard templates.
- Unnecessary animations.
- Oversized decorative icons.
- Randomly different button styles.

## Responsive design

All screens must work on:

- Mobile: 360px and above.
- Tablet: 768px and above.
- Desktop: 1024px and above.
- Large screens: 1440px and above.

Prioritise mobile usability because wedding guests will primarily open shared links on their phones.

---

# 6. WEBSITE INFORMATION ARCHITECTURE

Create the following route structure.

## Public marketing website

- `/` — Homepage
- `/how-it-works` — Explanation of the product
- `/inspiration` — Wishlist inspiration
- `/about` — About EverAfter
- `/faq` — Frequently asked questions
- `/contact` — Contact page
- `/privacy` — Privacy policy
- `/terms` — Terms and conditions

## Authentication

- `/login`
- `/register`
- `/forgot-password`
- `/verify-email`
- `/reset-password`

## Couple dashboard

- `/dashboard`
- `/dashboard/wedding`
- `/dashboard/wishlist`
- `/dashboard/wishlist/new`
- `/dashboard/wishlist/[id]/edit`
- `/dashboard/contributions`
- `/dashboard/gifts`
- `/dashboard/settings`
- `/dashboard/settings/privacy`

## Public wedding experience

- `/w/[slug]`
- `/w/[slug]/dream/[id]`

## Guest contribution

- `/contribute/[itemId]`
- `/checkout/success`
- `/checkout/failed`
- `/checkout/pending`

## Physical gift reservations

- `/reserve/[itemId]`
- `/reservation/[token]`

## Administration

- `/admin`
- `/admin/users`
- `/admin/weddings`
- `/admin/payments`
- `/admin/contributions`
- `/admin/gifts`
- `/admin/reports`
- `/admin/categories`

Add appropriate loading, empty, error, not-found and unauthorized states.

---

# 7. HOMEPAGE REQUIREMENTS

Build a premium marketing homepage.

## Section 1 — Navigation

Logo: EverAfter.

Navigation:

- How It Works
- Explore Inspiration
- About Us
- Login
- Create Your Wishlist

Use a clean, elegant navigation with a responsive mobile menu.

## Section 2 — Hero

Large editorial wedding image.

Headline:

"Give them something they'll remember forever."

Description:

"Turn traditional wedding gifts into meaningful dreams, experiences and beautiful beginnings."

Primary CTA:

"Create Your Wedding Wishlist"

Secondary CTA:

"See How It Works"

Use a tasteful image treatment and subtle entrance animation.

## Section 3 — How It Works

Three steps:

1. Create your wedding wishlist.
2. Share it with your loved ones.
3. Let everyone make your dreams come true.

## Section 4 — Dream Categories

Show beautiful image cards:

- Honeymoon & Travel
- First Home
- Experiences
- Home Essentials
- Gadgets & Lifestyle
- Special Dreams

## Section 5 — Group Gifting

Explain how multiple guests can contribute towards one expensive dream.

Example:

A ₹1,50,000 honeymoon funded by 35 friends and relatives.

## Section 6 — Physical Gifts

Explain how guests can purchase physical items from the wishlist.

## Section 7 — Example Wedding Wishlist

Show a visually attractive demonstration.

Use clearly labelled sample content, not fake real customer data.

## Section 8 — Emotional CTA

"Your wedding is the beginning of a beautiful story. Let your loved ones be part of it."

CTA: Create Your Wishlist.

## Section 9 — Footer

Include navigation, social links, support and legal pages.

---

# 8. COUPLE ONBOARDING

Implement a complete onboarding experience.

### Step 1: Registration

Fields:

- Full name
- Email
- Password
- Confirm password

Support Google authentication if properly configured.

### Step 2: Couple details

Fields:

- Partner 1 name
- Partner 2 name
- Couple profile photograph

### Step 3: Wedding details

Fields:

- Wedding date
- Wedding city
- Venue
- Short couple story

### Step 4: Wedding page customisation

Allow:

- Cover image upload.
- Profile photograph.
- Wedding page title.
- Short description.

### Step 5: Create the first wishlist item

Let the couple add their first dream.

### Step 6: Preview

Show a preview of the public wedding page.

### Step 7: Publish

Generate a unique URL:

`/w/rahul-priya`

Slug generation must handle duplicates and allow users to edit their slug if available.

A draft wedding must not be publicly accessible.

Allow onboarding to resume if the user leaves before completion.

---

# 9. COUPLE DASHBOARD

Build a premium dashboard with a sidebar on desktop and an appropriate mobile navigation.

## Overview page

Show real database-backed statistics:

- Total verified contributions.
- Number of contributors.
- Number of wishlist items.
- Dreams fully funded.
- Remaining funding.
- Physical gifts reserved.
- Physical gifts marked purchased.

Provide:

- Recent activity.
- Wishlist overview.
- Wedding page preview.
- Copy public link.
- WhatsApp sharing.

Never use hardcoded statistics in the actual dashboard.

For empty accounts, provide beautiful onboarding and empty states.

## Wedding management

Allow couples to:

- Update couple names.
- Update date and venue.
- Change profile image.
- Change cover image.
- Edit wedding story.
- Publish/unpublish.
- Preview public page.

## Wishlist management

Allow:

- Create.
- Edit.
- Delete.
- Reorder.
- Activate/deactivate.
- Mark completed.

Use confirmation dialogs for destructive operations.

Do not physically delete items with associated financial history. Archive or deactivate them instead.

---

# 10. WISHLIST ITEM TYPES

Support two primary types.

## A. Cash dreams

Examples:

- Singapore honeymoon.
- First home down payment.
- Dream vacation.
- First family car.
- Anniversary experience.
- Charity contribution.

Fields:

- Title.
- Description.
- Category.
- Cover image.
- Target amount.
- Allow contributions.
- Suggested contribution amounts.
- Visibility.
- Display order.

The target amount is stored in integer paise.

Example:

₹1,50,000 = 15,000,000 paise.

Show:

- Target amount.
- Verified contributed amount.
- Remaining amount.
- Progress percentage.
- Number of contributors.

Do not count pending, failed or refunded contributions as successful funding.

Allow contributions beyond the target only when explicitly enabled by the couple. Otherwise, prevent overfunding through a server-side atomic operation.

## B. Physical gifts

Examples:

- Coffee machine.
- Television.
- Sofa.
- Furniture.
- Camera.
- Home appliances.

Fields:

- Title.
- Description.
- Category.
- Image.
- Product price.
- External purchase URL.
- Allow reservation.
- Allow cash contribution (optional).
- Display order.

Guests can reserve physical gifts.

For the initial MVP, do not implement shipping, fulfilment or a complete e-commerce checkout.

External product purchases must be clearly distinguished from payments processed by EverAfter.

---

# 11. PUBLIC WEDDING PAGE

This is the most important experience in the entire product.

It must feel personalised and emotionally engaging.

Build the following sections.

## Hero

- Couple's names.
- Wedding date.
- Large cover photograph.
- Elegant typography.
- Personal message.

## Couple story

Show their introduction and story.

## Wedding details

Show date, venue and city if the couple chooses to publish them.

## Wishlist

Display cards for all active public wishlist items.

Each card should show:

- Image.
- Title.
- Category.
- Short description.
- Target price or product price.
- Funding progress if applicable.
- Number of contributors where permitted.
- Contribute or View Gift CTA.

## Contribution privacy

Allow couples to control:

- Whether contributor names are public.
- Whether contribution amounts are public.
- Whether guest messages are public.
- Whether anonymous contributions are allowed.

Respect those settings consistently across all public pages.

## Closing section

"Your love and blessings mean the world to us."

Allow guests to share the wedding page.

The page must be SEO-friendly, fast and mobile responsive.

Use appropriate metadata and social sharing previews.

---

# 12. GUEST CONTRIBUTION EXPERIENCE

Guests must not need an account.

### Step 1

Open the couple's wedding URL.

### Step 2

Select a cash dream.

### Step 3

Select a suggested amount or enter a custom amount.

Suggested amounts:

- ₹101
- ₹501
- ₹1,001
- ₹2,001
- ₹5,001

Allow custom amounts within configured minimum and maximum limits.

### Step 4

Enter guest details:

- Name.
- Email.
- Personal message.
- Anonymous contribution checkbox.

Validate the guest's email and amount.

### Step 5

Review contribution.

Show:

- Couple's names.
- Dream title.
- Contribution amount.
- Guest message.
- Any applicable disclosed fees.

### Step 6

Proceed to payment.

### Step 7

Show payment status.

Support:

- Success.
- Failed.
- Pending.
- Retry where appropriate.

Never rely solely on a browser redirect to determine whether payment succeeded.

### Step 8

Show a beautiful confirmation page.

Example:

"Your gift is now part of their story. Thank you for making their dream a little closer."

---

# 13. PAYMENT INTEGRATION

This requires special care.

Use Razorpay as the initial provider to investigate, but do not assume a standard merchant account supports third-party couple settlements.

Investigate Razorpay Route or another provider-approved marketplace/linked-account model.

Before live payment activation, obtain confirmation of:

- Platform eligibility.
- Merchant and recipient KYC.
- Payment collection permissions.
- Settlement model.
- Refund and chargeback responsibilities.
- Applicable regulatory and tax obligations.

Do not collect or distribute customer funds through an ordinary platform account without an approved structure.

## Payment architecture

Create a provider-independent interface.

Suggested structure:

`src/lib/payments/`

- `payment-provider.ts`
- `razorpay-provider.ts`
- `payment-service.ts`
- `payment-validation.ts`
- `webhook-handler.ts`

The rest of the application must not depend directly on Razorpay-specific implementation details.

## Payment lifecycle

1. Guest submits contribution.
2. Server validates the wedding and wishlist item.
3. Server calculates the permitted amount.
4. Create a pending contribution.
5. Create a payment order using the configured provider.
6. Return safe checkout information.
7. Guest completes checkout.
8. Server verifies the payment signature.
9. Provider webhook independently confirms payment.
10. Update payment and contribution records.
11. Update funding totals.
12. Notify the couple and guest.

Implement idempotency.

Handle duplicate webhooks safely.

Store provider event IDs.

Never expose API secrets or Supabase service-role credentials to the browser.

Use integer paise for all financial values.

## Payment configuration

Create an environment template:

`RAZORPAY_KEY_ID=`
`RAZORPAY_KEY_SECRET=`
`RAZORPAY_WEBHOOK_SECRET=`
`PAYMENT_PROVIDER=razorpay`
`PAYMENTS_ENABLED=false`

Payments must remain disabled until the provider configuration and settlement arrangement are approved.

Build a safe development/test adapter for local testing. Clearly distinguish simulated test transactions from real payments.

---

# 14. PHYSICAL GIFT RESERVATION

This is a separate workflow.

### Guest experience

1. Open the wishlist.
2. Select a physical gift.
3. Click Reserve Gift.
4. Enter name and email.
5. Confirm reservation.
6. Receive a reservation link.
7. Open external shopping URL.
8. Purchase the gift.
9. Return to EverAfter.
10. Mark it as purchased.

### Reservation states

- available
- reserved
- purchased
- cancelled
- expired

Implement reservation expiry.

Use atomic database operations to prevent simultaneous reservations.

Provide a secure random reservation token.

Do not expose reservation tokens in public wishlist data.

Only the guest with the valid reservation token and the wedding owners should be able to access relevant reservation actions.

Clearly label guest-confirmed purchases as unverified unless there is an actual store integration.

---

# 15. DATABASE ARCHITECTURE

Use Supabase PostgreSQL.

Create migrations under:

`supabase/migrations/`

Use UUID primary keys and TIMESTAMPTZ timestamps.

All financial amounts must use BIGINT in integer paise.

## Table: profiles

- id UUID PRIMARY KEY REFERENCES auth.users
- full_name TEXT
- email TEXT
- avatar_url TEXT
- phone TEXT
- created_at TIMESTAMPTZ
- updated_at TIMESTAMPTZ

## Table: weddings

- id UUID PRIMARY KEY
- owner_id UUID REFERENCES profiles
- title TEXT
- partner_one_name TEXT
- partner_two_name TEXT
- slug TEXT UNIQUE
- cover_image TEXT
- profile_image TEXT
- story TEXT
- wedding_date DATE
- venue TEXT
- city TEXT
- currency TEXT DEFAULT 'INR'
- status TEXT
- is_public BOOLEAN
- created_at TIMESTAMPTZ
- updated_at TIMESTAMPTZ

Statuses: draft, published, archived.

## Table: wedding_members

- id UUID PRIMARY KEY
- wedding_id UUID REFERENCES weddings
- user_id UUID REFERENCES profiles
- role TEXT
- created_at TIMESTAMPTZ

Roles: owner, partner, editor.

Enforce unique wedding/user membership.

## Table: wishlist_items

- id UUID PRIMARY KEY
- wedding_id UUID REFERENCES weddings
- title TEXT
- description TEXT
- category TEXT
- item_type TEXT
- target_amount BIGINT
- product_price BIGINT
- image_url TEXT
- external_url TEXT
- allow_contributions BOOLEAN
- allow_overfunding BOOLEAN
- is_public BOOLEAN
- status TEXT
- sort_order INTEGER
- created_at TIMESTAMPTZ
- updated_at TIMESTAMPTZ

Item types: cash, physical.

## Table: contributions

- id UUID PRIMARY KEY
- wishlist_item_id UUID REFERENCES wishlist_items
- guest_name TEXT
- guest_email TEXT
- amount BIGINT
- message TEXT
- is_anonymous BOOLEAN
- status TEXT
- created_at TIMESTAMPTZ
- updated_at TIMESTAMPTZ

Statuses: pending, paid, failed, refunded, partially_refunded.

Do not allow public users to query this table directly.

Use controlled server-side operations and public-safe views or functions.

## Table: payments

- id UUID PRIMARY KEY
- contribution_id UUID REFERENCES contributions
- provider TEXT
- provider_order_id TEXT
- provider_payment_id TEXT
- amount BIGINT
- currency TEXT
- status TEXT
- captured_at TIMESTAMPTZ
- created_at TIMESTAMPTZ

## Table: payment_events

- id UUID PRIMARY KEY
- provider_event_id TEXT UNIQUE
- event_type TEXT
- payload JSONB
- status TEXT
- processed_at TIMESTAMPTZ
- created_at TIMESTAMPTZ

Restrict access to raw webhook payloads.

## Table: gift_reservations

- id UUID PRIMARY KEY
- wishlist_item_id UUID REFERENCES wishlist_items
- guest_name TEXT
- guest_email TEXT
- status TEXT
- reservation_token_hash TEXT
- expires_at TIMESTAMPTZ
- purchased_at TIMESTAMPTZ
- created_at TIMESTAMPTZ
- updated_at TIMESTAMPTZ

Store a hash of the reservation token rather than the raw token.

## Table: notifications

- id UUID PRIMARY KEY
- wedding_id UUID REFERENCES weddings
- recipient_id UUID REFERENCES profiles
- type TEXT
- title TEXT
- body TEXT
- is_read BOOLEAN
- created_at TIMESTAMPTZ

## Table: reports

- id UUID PRIMARY KEY
- wedding_id UUID REFERENCES weddings
- reporter_email TEXT
- reason TEXT
- description TEXT
- status TEXT
- created_at TIMESTAMPTZ

## Additional financial architecture

Implement refund records or an equivalent auditable refund ledger.

Never overwrite original payment amounts when processing refunds.

Keep all payment status changes auditable.

Do not delete completed contribution or payment records.

Create indexes for frequently queried columns.

Add appropriate foreign-key constraints and check constraints.

---

# 16. DATABASE SECURITY AND RLS

Enable RLS on every table.

Define policies for:

### Profiles

Users can read and update their own profiles.

### Weddings

Wedding members can access and manage their authorised wedding.

Public visitors can only access published, public wedding information.

### Wishlist items

Wedding members can create, edit and manage their own items.

Public visitors can only access active, publicly visible wishlist items belonging to published weddings.

### Contributions

No unrestricted public SELECT access.

Guests submit contributions through controlled server-side endpoints.

Wedding owners can see contribution information needed for their dashboard, subject to privacy settings.

### Payments

Only authorised server-side payment operations and admins can access sensitive payment records.

### Gift reservations

Guest access must be restricted to valid reservation-token operations.

### Admin

Verify admin roles server-side.

Never trust client-provided role information.

Never expose the Supabase service-role key.

Create a security document explaining all RLS policies.

---

# 17. ADMIN DASHBOARD

Create a separate protected admin area.

## Overview

Show:

- Total users.
- Total weddings.
- Published weddings.
- Total verified contribution volume.
- Pending payments.
- Failed payments.
- Active reservations.
- Reported content.

## Users

- Search.
- View.
- Suspend.
- Review activity.

## Weddings

- Search wedding pages.
- View details.
- Review public content.
- Suspend abusive pages.

## Payments

- View transactions.
- Search by provider reference.
- View payment status.
- View refunds.
- Reconcile payment events.

## Reports

- Review reports.
- Take action.
- Record admin decisions.

Use a proper role-based authorisation mechanism.

Do not implement admin access through a simple client-side hidden menu.

---

# 18. EMAIL NOTIFICATIONS

Integrate Resend.

Create branded email templates.

Required emails:

### Authentication

- Welcome.
- Email verification.
- Password reset.

### Contributions

- Guest contribution confirmation.
- Couple contribution notification.
- Payment failure notification where appropriate.
- Refund notification.

### Physical gifts

- Reservation confirmation.
- Reservation expiry reminder.
- Gift marked purchased notification.

### Wedding

- Wedding published.
- Wedding page updated where relevant.

Use a central notification service.

Email failures must not invalidate successful payments.

---

# 19. WHATSAPP SHARING

Implement WhatsApp sharing through a share URL.

Example:

"Hey! We're getting married and would love you to be part of our journey.

We've created a little wishlist where you can help us make some dreams come true.

Explore our wedding page: [Wedding URL]

With love,
Rahul & Priya"

Use the actual couple names and public wedding URL.

Also implement copy-link functionality using the browser clipboard API.

Do not require WhatsApp Business API for basic link sharing.

---

# 20. PROJECT FOLDER STRUCTURE

Use a feature-oriented architecture.

```text
everafter/
│
├── public/
│   ├── images/
│   ├── icons/
│   └── fonts/
│
├── src/
│   ├── app/
│   │   ├── (marketing)/
│   │   ├── (auth)/
│   │   ├── (dashboard)/
│   │   ├── w/
│   │   ├── contribute/
│   │   ├── checkout/
│   │   ├── reserve/
│   │   ├── reservation/
│   │   ├── admin/
│   │   └── api/
│   │
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── wedding/
│   │   ├── wishlist/
│   │   ├── contribution/
│   │   ├── gifts/
│   │   └── dashboard/
│   │
│   ├── features/
│   │   ├── auth/
│   │   ├── weddings/
│   │   ├── wishlist/
│   │   ├── contributions/
│   │   ├── payments/
│   │   ├── reservations/
│   │   └── notifications/
│   │
│   ├── lib/
│   │   ├── supabase/
│   │   ├── payments/
│   │   ├── email/
│   │   ├── validations/
│   │   ├── security/
│   │   └── utils/
│   │
│   ├── hooks/
│   ├── types/
│   ├── config/
│   └── styles/
│
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── config.toml
│
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
│
├── docs/
│   ├── PROJECT_PLAN.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_SCHEMA.md
│   ├── SECURITY.md
│   ├── PAYMENT_FLOW.md
│   ├── API_DOCUMENTATION.md
│   ├── DEVELOPMENT_PROGRESS.md
│   └── DEPLOYMENT.md
│
├── .env.example
├── .gitignore
├── README.md
├── package.json
└── ...
```

You may adjust this structure when necessary, but preserve clear separation between UI, business logic, data access and integrations.

---

# 21. API AND SERVER-SIDE OPERATIONS

Implement secure server-side endpoints.

Suggested endpoints:

### Weddings

- GET `/api/weddings/[slug]`
- POST `/api/weddings`
- PATCH `/api/weddings/[id]`
- POST `/api/weddings/[id]/publish`

### Wishlist

- POST `/api/wishlist`
- PATCH `/api/wishlist/[id]`
- DELETE `/api/wishlist/[id]`
- GET `/api/wishlist/[id]`

### Contributions

- POST `/api/contributions`
- GET `/api/contributions/[id]/status`

### Payments

- POST `/api/payments/create-order`
- POST `/api/payments/verify`
- POST `/api/webhooks/razorpay`

### Gift reservations

- POST `/api/reservations`
- GET `/api/reservations/[token]`
- POST `/api/reservations/[token]/confirm-purchase`
- POST `/api/reservations/[token]/cancel`

### Admin

- GET `/api/admin/overview`
- GET `/api/admin/payments`
- GET `/api/admin/weddings`
- GET `/api/admin/users`

Validate all incoming requests using Zod.

Enforce ownership and permissions on the server.

Avoid duplicating business logic across endpoints.

---

# 22. TESTING REQUIREMENTS

Use:

- Vitest for unit tests.
- React Testing Library for component tests.
- Playwright for end-to-end testing.

Required test scenarios:

### Authentication

- Successful registration.
- Duplicate email.
- Invalid credentials.
- Password reset.
- Unauthenticated dashboard access.

### Wedding

- Create wedding.
- Update wedding.
- Duplicate slug.
- Publish wedding.
- Access unpublished wedding.
- Access another user's wedding dashboard.

### Wishlist

- Create cash dream.
- Create physical gift.
- Edit item.
- Archive item.
- Invalid amounts.
- Public visibility rules.

### Contributions

- Valid custom amount.
- Below minimum amount.
- Above maximum amount.
- Anonymous contribution.
- Public message visibility.
- Pending payment.
- Failed payment.
- Verified payment.
- Duplicate webhook.
- Refund handling.
- Overfunding prevention.

### Physical gifts

- Successful reservation.
- Simultaneous reservation attempts.
- Expired reservation.
- Cancelled reservation.
- Mark as purchased.
- Invalid reservation token.

### Security

- Cross-user access attempts.
- RLS enforcement.
- Invalid admin access.
- Secret exposure checks.
- API rate limits.

### Performance

- Responsive public wedding pages.
- Optimised image delivery.
- No unnecessary client-side JavaScript.
- No obvious layout shifts.
- Appropriate loading states.

---

# 23. DEVELOPMENT ROADMAP

Develop in the following phases.

## PHASE 0 — Project inspection and planning

Tasks:

- Inspect environment.
- Inspect existing repository.
- Confirm Node.js and package manager.
- Initialise Next.js if needed.
- Create documentation.
- Establish coding conventions.
- Create implementation checklist.

Deliverables:

- Working project foundation.
- README.
- Project plan.
- Architecture document.

## PHASE 1 — Brand and design system

Tasks:

- Implement fonts.
- Create CSS variables.
- Implement colour tokens.
- Create button variants.
- Create inputs.
- Create cards.
- Create dialogs.
- Create navigation.
- Create responsive layouts.
- Implement reusable components.

Deliverables:

- Design system.
- Component library.
- Responsive layout.
- Homepage.

## PHASE 2 — Backend foundation

Tasks:

- Configure Supabase.
- Configure authentication.
- Create SQL migrations.
- Create relationships.
- Implement RLS.
- Configure storage.
- Implement typed database access.
- Add seed data.
- Test security policies.

Deliverables:

- Functional database.
- Authentication.
- Secure data access.
- Database documentation.

## PHASE 3 — Couple experience

Tasks:

- Registration.
- Login.
- Onboarding.
- Wedding creation.
- Wedding editing.
- Photo uploads.
- Dashboard.
- Wishlist CRUD.
- Privacy settings.
- Publish/unpublish.

Deliverables:

- Complete couple workflow.

## PHASE 4 — Guest experience

Tasks:

- Public wedding page.
- Dynamic wishlist.
- Dream details.
- Contribution forms.
- Guest information.
- Anonymous options.
- Personal messages.
- WhatsApp sharing.

Deliverables:

- Complete public guest experience.

## PHASE 5 — Payment integration

Tasks:

- Payment provider investigation.
- Provider interface.
- Test payment adapter.
- Contribution records.
- Payment order creation.
- Signature verification.
- Webhook handling.
- Payment state transitions.
- Refund handling.
- Contribution totals.

Deliverables:

- Tested payment workflow.
- Live payment activation checklist.

Do not enable live payments without the required provider approval.

## PHASE 6 — Physical gift management

Tasks:

- Gift reservations.
- Reservation tokens.
- Reservation expiry.
- External store links.
- Purchase status.
- Couple gift management.
- Concurrency testing.

Deliverables:

- Complete physical gifting workflow.

## PHASE 7 — Admin and notifications

Tasks:

- Admin authentication.
- Admin overview.
- User management.
- Wedding management.
- Payment monitoring.
- Reports.
- Email notifications.

Deliverables:

- Functional administration system.

## PHASE 8 — QA and production preparation

Tasks:

- Unit testing.
- Integration testing.
- End-to-end testing.
- Security audit.
- Responsive audit.
- SEO.
- Performance.
- Error monitoring.
- Deployment configuration.

Deliverables:

- Production-ready release candidate.
- Deployment documentation.
- QA report.

---

# 24. ENVIRONMENT VARIABLES

Create `.env.example`.

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

RESEND_API_KEY=
EMAIL_FROM=

PAYMENT_PROVIDER=razorpay
PAYMENTS_ENABLED=false

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=

SENTRY_DSN=
```

Use current Supabase key naming where applicable.

Never commit actual secrets.

Validate environment variables on startup.

Provide clear errors when required environment variables are missing.

---

# 25. SEO AND PERFORMANCE

Implement:

- Page-specific titles.
- Meta descriptions.
- Open Graph images.
- Twitter/social metadata.
- Dynamic wedding page metadata.
- Sitemap.
- Robots.txt.
- Canonical URLs.
- Structured data where appropriate.
- Optimised images.
- Lazy loading.
- Accessible semantic HTML.

Public wedding pages should be indexable only when the couple explicitly allows it.

Support `noindex` for private or unlisted pages.

---

# 26. PRODUCT ANALYTICS

Set up PostHog with privacy-conscious event tracking.

Track:

- `signup_completed`
- `wedding_created`
- `wedding_published`
- `wishlist_item_created`
- `wedding_page_viewed`
- `dream_viewed`
- `contribution_started`
- `checkout_started`
- `contribution_completed`
- `gift_reserved`
- `gift_marked_purchased`
- `wedding_link_shared`

Do not send payment secrets, full guest email addresses or sensitive personal information to analytics.

---

# 27. SAMPLE SEED DATA

Create clearly labelled development-only seed data.

Sample wedding:

Rahul & Priya

Wedding date: 20 February 2027

City: Jaipur

Sample wishlist:

1. Singapore Honeymoon — ₹1,50,000
2. First Home — ₹5,00,000
3. Coffee Machine — ₹18,999
4. Living Room Furniture — ₹75,000
5. Dream Vacation — ₹1,00,000

Include realistic demo data for dashboard development.

Never mix demo payments with real transactions.

---

# 28. QUALITY STANDARDS

The final product must meet these requirements.

## Code quality

- Strict TypeScript.
- No unnecessary `any`.
- Reusable components.
- Clear naming conventions.
- Separation of concerns.
- No duplicated business logic.
- Centralised error handling.
- Proper loading and empty states.
- No console errors.
- No broken links.

## UX quality

- Consistent spacing.
- Consistent typography.
- Responsive navigation.
- Good form validation.
- Clear feedback messages.
- Accessible controls.
- Smooth interactions.
- Premium photography.
- Proper mobile layouts.

## Backend quality

- Validated requests.
- Secure database policies.
- Atomic financial operations.
- Idempotent payment webhooks.
- Safe reservation operations.
- Auditable financial records.
- Correct ownership checks.

## Production quality

- Build passes.
- Tests pass.
- No exposed secrets.
- No fake live payments.
- Deployment instructions exist.
- Environment variables are documented.

---

# 29. REQUIRED DOCUMENTATION

Maintain these files throughout development.

### PROJECT_PLAN.md

Complete implementation roadmap and milestones.

### ARCHITECTURE.md

Technical architecture, services and data flow.

### DATABASE_SCHEMA.md

Tables, fields, relationships, indexes and RLS policies.

### SECURITY.md

Authentication, authorisation, RLS and security considerations.

### PAYMENT_FLOW.md

Payment lifecycle, webhooks, refunds and provider configuration.

### API_DOCUMENTATION.md

Routes, request structures and response structures.

### DEVELOPMENT_PROGRESS.md

Track:

- Completed phases.
- Current phase.
- Pending tasks.
- Known bugs.
- Decisions.
- Blockers.

### DEPLOYMENT.md

Local setup, environment configuration, Supabase deployment and Vercel deployment.

Update documentation when architecture or implementation changes.

---

# 30. DEFINITION OF DONE

The MVP is considered complete only when:

1. A couple can create an account.
2. A couple can create and publish a wedding.
3. A couple can add cash dreams.
4. A couple can add physical gifts.
5. A couple can share a unique wedding link.
6. Guests can open the wedding page without registering.
7. Guests can submit monetary contributions.
8. Payment verification works securely in the configured test environment.
9. Verified payments update contribution progress correctly.
10. Failed and pending payments do not inflate funding.
11. Guests can reserve physical gifts.
12. Duplicate reservations are prevented.
13. Guests can leave personal messages.
14. Couple dashboard displays actual database records.
15. Admin can monitor platform activity.
16. Privacy rules are enforced.
17. The website is responsive.
18. Tests pass.
19. Production deployment documentation is complete.
20. Live payments remain disabled until the settlement model and provider approvals are confirmed.

---

# 31. HOW YOU SHOULD EXECUTE THIS PROJECT

Follow this exact execution process.

### First: Inspect

Inspect the current workspace and determine whether the project already exists.

Do not immediately start generating components.

### Second: Plan

Create the initial documentation and a detailed task checklist.

Identify dependencies and technical risks.

### Third: Establish foundation

Set up Next.js, TypeScript, Tailwind, Supabase integration and the design system.

### Fourth: Design and implement

Start with the homepage and public wedding experience.

Then implement authentication and the couple dashboard.

### Fifth: Build real backend functionality

Implement the database migrations, server-side operations, RLS and business logic.

### Sixth: Integrate external services

Implement email, payment abstraction, test payments and physical gift reservations.

### Seventh: Test

Run automated tests and manually inspect the main user journeys.

### Eighth: Prepare for deployment

Document the deployment process and required configuration.

## Important autonomous execution rule

Do not attempt to implement the entire platform in one enormous code-generation operation.

Work incrementally.

After completing each phase:

1. Run lint.
2. Run type checking.
3. Run relevant tests.
4. Run a production build when appropriate.
5. Fix any errors.
6. Update documentation.
7. Update `DEVELOPMENT_PROGRESS.md`.
8. Continue to the next phase.

If you encounter an unavailable API, missing credential or provider restriction, implement the parts that can be completed independently and document the exact blocker.

Do not fabricate API responses or claim an external integration is operational when it is not.

---

# 32. FIRST TASK — START THE PROJECT

Begin now.

I want you to:

**Task 1:** Inspect the current workspace.

**Task 2:** Check installed tools, Node.js, package manager and existing project structure.

**Task 3:** Initialise the Next.js application if needed.

**Task 4:** Create the documentation listed above.

**Task 5:** Establish the design system and brand foundation.

**Task 6:** Build the first version of the homepage with a premium wedding aesthetic.

**Task 7:** Run the application and verify it.

**Task 8:** Report what you completed, what works, and what is required next.

Do not stop at the planning stage. Begin implementing the project.

Your goal is to build EverAfter as a real, secure, scalable and beautiful product that can eventually be launched to actual couples and wedding guests.

**Remember the product philosophy:**

"We are not building another gift registry. We are building a platform where people come together to make someone's dreams come true."

**Now start building EverAfter.**
