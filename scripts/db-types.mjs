#!/usr/bin/env node
// Regenerates src/types/database.ts from supabase/migrations without Docker:
// builds a disposable local database, then runs `supabase gen types` against it.
//
//   scripts/test-db.sh start && npm run db:types
//
// With a linked Supabase project you can instead run:
//   npx supabase gen types typescript --linked --schema public > src/types/database.ts
import { execFileSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import path from "node:path"

import { buildDatabase, DEFAULT_SERVER_URL, ROOT } from "./db/lib.mjs"

const serverUrl = process.env.TEST_DB_SERVER_URL ?? DEFAULT_SERVER_URL
const url = await buildDatabase(serverUrl, "everafter_types", { seed: false })

const generated = execFileSync(
  "npx",
  ["supabase", "gen", "types", "typescript", `--remote=${url}`, "--schema", "public"],
  { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
)

const header = `// GENERATED FILE — do not edit by hand.
// Source: supabase/migrations via \`npm run db:types\` (scripts/db-types.mjs).
`
const outFile = path.join(ROOT, "src/types/database.ts")
writeFileSync(outFile, header + generated)
execFileSync("npx", ["prettier", "--write", outFile], { cwd: ROOT, stdio: "ignore" })
console.log(`Wrote ${path.relative(ROOT, outFile)}`)
