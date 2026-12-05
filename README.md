# EverAfter

**Make their dreams part of your blessings.**

EverAfter is a premium wedding wishlist and group-gifting platform for India. Couples publish a personalised wedding page
with _cash dreams_ (a honeymoon, a first home) that many guests can contribute towards, alongside _physical gifts_ guests can
reserve. Guests never need an account.

> **Status:** MVP in development — see [`docs/DEVELOPMENT_PROGRESS.md`](docs/DEVELOPMENT_PROGRESS.md).
> Live payments are **disabled** until the settlement model and provider approvals are confirmed.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional for the marketing site; required from Phase 2 onwards
npm run dev                  # http://localhost:3000
```

## Scripts

| Command                        | What it does                                               |
| ------------------------------ | ---------------------------------------------------------- |
| `npm run dev`                  | Development server (Turbopack)                             |
| `npm run build` / `npm start`  | Production build / serve                                   |
| `npm run lint`                 | ESLint                                                     |
| `npm run typecheck`            | Route type generation + `tsc --noEmit`                     |
| `npm test`                     | Vitest unit and component tests                            |
| `npm run test:e2e`             | Playwright end-to-end tests (needs `npm run build` first)  |
| `npm run format`               | Prettier with Tailwind class sorting                       |
| `npm run check`                | lint → typecheck → test → build                            |
| `npm run db:start` / `db:stop` | Disposable local PostgreSQL for database tests (no Docker) |
| `npm run test:db`              | Migrations, constraints, RLS and dashboard-function tests  |
| `npm run db:types`             | Regenerate `src/types/database.ts` from the migrations     |

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Zod · React Hook Form ·
Supabase (Postgres, Auth, Storage; RLS-tested) · Razorpay via a provider interface (live payments off) · Resend · Vitest · Playwright.

> This project uses Next.js 16, which differs from older documentation. Read the bundled guides in
> `node_modules/next/dist/docs/` before using a Next.js API (see [`AGENTS.md`](AGENTS.md)).

## Documentation

| Document                                                       | Contents                                                        |
| -------------------------------------------------------------- | --------------------------------------------------------------- |
| [`PROJECT_BRIEF.md`](PROJECT_BRIEF.md)                         | Product specification (source of truth)                         |
| [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md)                 | Phases, checklists, milestones, dependencies, risks             |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)                 | Technical architecture and data flow                            |
| [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md)               | Brand tokens, typography, components, accessibility decisions   |
| [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md)           | Tables, constraints, indexes, RLS                               |
| [`docs/SECURITY.md`](docs/SECURITY.md)                         | AuthN/AuthZ, RLS, secrets, privacy and regulatory flags         |
| [`docs/PAYMENT_FLOW.md`](docs/PAYMENT_FLOW.md)                 | Payment lifecycle, webhooks, refunds, live activation checklist |
| [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md)       | Routes, requests, responses                                     |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)                     | Local setup, environments, Supabase and Vercel                  |
| [`docs/CONVENTIONS.md`](docs/CONVENTIONS.md)                   | Coding conventions                                              |
| [`docs/ASSET_CREDITS.md`](docs/ASSET_CREDITS.md)               | Photography sources and licensing notes                         |
| [`docs/DEVELOPMENT_PROGRESS.md`](docs/DEVELOPMENT_PROGRESS.md) | Phase status, decisions, blockers, known issues                 |

## Launching

All phases (0–8) are built. Before launch, follow **[MANUAL_SETUP.md](MANUAL_SETUP.md)** (Supabase, Resend, Razorpay, Vercel, approvals). QA results: [docs/QA_REPORT.md](docs/QA_REPORT.md).
