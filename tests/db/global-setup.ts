import type { TestProject } from "vitest/node"

import { buildDatabase, DEFAULT_SERVER_URL } from "../../scripts/db/lib.mjs"

declare module "vitest" {
  export interface ProvidedContext {
    databaseUrl: string
  }
}

/** Builds a fresh `everafter_test` database (shim + all migrations + seed) once per test run. */
export default async function setup(project: TestProject) {
  const serverUrl = process.env.TEST_DB_SERVER_URL ?? DEFAULT_SERVER_URL
  try {
    const url = await buildDatabase(serverUrl, "everafter_test")
    project.provide("databaseUrl", url)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(
      `Could not prepare the test database at ${serverUrl}.\n` +
        `Start the disposable cluster with "npm run db:start" (or set TEST_DB_SERVER_URL).\n${message}`
    )
  }
}
