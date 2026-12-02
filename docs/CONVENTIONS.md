# EverAfter — Coding Conventions

## Language and types

- TypeScript `strict`. No `any` — use `unknown` and narrow. No non-null assertions on external data.
- Validate every external input (forms, route params, webhooks, env) with **Zod**; derive types with `z.infer`.
- Money is always integer **paise** (`Paise` type alias in `src/lib/money.ts`). Never use floats for money; convert only at the UI edge.
- Dates from the DB are ISO strings; format with `Intl` using locale `en-IN` and time zone `Asia/Kolkata`.

## Next.js 16

- Read the matching guide in `node_modules/next/dist/docs/` before using an API (see `AGENTS.md`).
- Server Components by default. Add `"use client"` only for interactivity, and keep client components small and leaf-level.
- Cache Components is on: wrap runtime data (`cookies()`, `params`, DB reads) in `<Suspense>` or `"use cache"` + `cacheLife`. Never `"use cache"` session-specific data.
- Use `proxy.ts` (not `middleware.ts`). Request APIs are async.
- Server-only modules start with `import "server-only"`.

## Structure

- `components/` render, `features/` decide, `lib/` integrate (see `ARCHITECTURE.md` §3).
- One component per file; file names `kebab-case.tsx`; components `PascalCase`; hooks `use-thing.ts` exporting `useThing`.
- Co-locate a feature's `schema.ts`, `actions.ts` (Server Actions), `queries.ts` (server reads) and `service.ts` (domain logic).
- Import with the `@/` alias; public assets with `@public/`.

## UI

- Use design tokens (`bg-background`, `text-muted-foreground`, `bg-primary`…) — never raw hex in components.
- Use the shared `Button` variants; do not invent one-off button styles.
- Every interactive control has an accessible name; icons-only buttons need `aria-label`; decorative images use `alt=""`.
- Every list/data view needs loading, empty and error states.
- Animations: CSS first, `motion` only when interaction requires it; always respect `prefers-reduced-motion`.
- Copy: British/Indian English spelling ("colour", "personalised"), INR formatting via `formatINR()` (e.g. ₹1,50,000).

## Errors and logging

- Server Actions return a typed result `{ ok: true, data } | { ok: false, error }` — never throw for expected failures.
- Unexpected errors bubble to `error.tsx` boundaries and are reported (Sentry in Phase 8).
- Never log secrets, tokens, full emails or payment payloads.

## Database

- Schema changes are new files in `supabase/migrations/` (`npx supabase migration new <name>`); never edit an applied migration.
- Every new table: enable RLS, revoke from `anon`/`authenticated`, grant only what is needed (per column for sensitive fields),
  add policies, and add tests in `tests/db`.
- Security-definer helpers go in the `private` schema with `set search_path = ''`.
- Money columns are `bigint` paise with `> 0` checks; financial tables get no-delete and immutable-amount triggers.
- Regenerate types after every schema change: `npm run db:types`. Select explicit columns from `gift_reservations`.
- Never use the admin (secret-key) client where the user-scoped client plus RLS can do the job.

## Tests

- Unit tests next to the domain in `tests/unit/**` (Vitest); E2E in `tests/e2e/**` (Playwright).
- Pure logic (money, validation, state machines) must have unit tests before it is used in a flow.

## Formatting and commits

- Prettier (`npm run format`) with `prettier-plugin-tailwindcss`; no semicolons, double quotes (matches shadcn output).
- Conventional commit prefixes: `feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`.
