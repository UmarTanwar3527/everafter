import { defineConfig } from "vitest/config"

// Database tests: migrations, constraints, RLS and public API against a disposable Postgres.
// Start the database first: `npm run db:start` (or point TEST_DB_SERVER_URL at a disposable server).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    globalSetup: ["./tests/db/global-setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 120_000,
  },
})
