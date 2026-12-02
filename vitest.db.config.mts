import { defineConfig } from "vitest/config"

// Database tests: migrations, constraints, RLS and public API against a disposable Postgres.
// Start the database first: `npm run db:start` (or point TEST_DB_SERVER_URL at a disposable server).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    globalSetup: ["./tests/db/global-setup.ts"],
    // One file at a time: the concurrency tests commit real rows (and clean them up), so they must not
    // overlap with tests that assert exact counts.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 120_000,
  },
})
