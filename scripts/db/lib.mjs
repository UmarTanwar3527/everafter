// Shared helpers for building a disposable database from supabase/migrations.
// Used by the database test suite (tests/db) and type generation (scripts/db-types.mjs).
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

import pg from "pg"

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
export const DEFAULT_SERVER_URL = "postgres://postgres@localhost:54329/postgres"

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"])

/**
 * Refuses to touch anything that is not clearly a local, disposable database.
 * These helpers DROP databases, so a misconfigured URL must never reach a real project.
 */
function assertDisposable(serverUrl, databaseName) {
  const url = new URL(serverUrl)
  if (!LOCAL_HOSTS.has(url.hostname) && process.env.ALLOW_REMOTE_TEST_DB !== "1") {
    throw new Error(
      `Refusing to use non-local database server ${url.hostname}. Set ALLOW_REMOTE_TEST_DB=1 only for a disposable CI server.`
    )
  }
  if (!/^everafter_[a-z0-9_]+$/.test(databaseName)) {
    throw new Error(
      `Refusing to recreate database "${databaseName}": disposable databases must be named everafter_*`
    )
  }
}

export function databaseUrl(serverUrl, databaseName) {
  const url = new URL(serverUrl)
  url.pathname = `/${databaseName}`
  return url.toString()
}

async function withClient(connectionString, fn) {
  const client = new pg.Client({ connectionString })
  await client.connect()
  try {
    return await fn(client)
  } finally {
    await client.end()
  }
}

export async function runSqlFile(connectionString, file) {
  const sql = await readFile(file, "utf8")
  await withClient(connectionString, async (client) => {
    try {
      await client.query(sql)
    } catch (error) {
      error.message = `${path.relative(ROOT, file)}: ${error.message}`
      throw error
    }
  })
}

export async function migrationFiles() {
  const dir = path.join(ROOT, "supabase/migrations")
  return (await readdir(dir))
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => path.join(dir, name))
}

/** Drops and recreates `databaseName`, then applies the Supabase shim, every migration and (optionally) the seed. */
export async function buildDatabase(serverUrl, databaseName, { seed = true } = {}) {
  assertDisposable(serverUrl, databaseName)

  await withClient(serverUrl, async (client) => {
    await client.query(`drop database if exists ${databaseName} with (force)`)
    await client.query(`create database ${databaseName}`)
  })

  const url = databaseUrl(serverUrl, databaseName)
  await runSqlFile(url, path.join(ROOT, "tests/db/supabase-shim.sql"))
  for (const file of await migrationFiles()) {
    await runSqlFile(url, file)
  }
  if (seed) {
    await runSqlFile(url, path.join(ROOT, "supabase/seed.sql"))
  }
  return url
}
