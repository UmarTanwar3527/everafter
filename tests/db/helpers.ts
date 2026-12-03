import pg from "pg"
import { afterAll, inject } from "vitest"

/** Fixed IDs from supabase/seed.sql. */
export const seed = {
  rahul: "11111111-1111-4111-8111-111111111111",
  priya: "22222222-2222-4222-8222-222222222222",
  aisha: "33333333-3333-4333-8333-333333333333",
  admin: "99999999-9999-4999-8999-999999999999",
  rahulWedding: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  aishaWedding: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  singapore: "c0000000-0000-4000-8000-000000000001",
  firstHome: "c0000000-0000-4000-8000-000000000002",
  coffee: "c0000000-0000-4000-8000-000000000003",
  livingRoom: "c0000000-0000-4000-8000-000000000004",
  paidContribution: "d0000000-0000-4000-8000-000000000001",
} as const

export type Actor =
  { role: "anon" } | { role: "authenticated"; userId: string } | { role: "service_role" }

export const anon: Actor = { role: "anon" }
export const service: Actor = { role: "service_role" }
export const user = (userId: string): Actor => ({ role: "authenticated", userId })

let pool: pg.Pool | undefined

function getPool() {
  pool ??= new pg.Pool({ connectionString: inject("databaseUrl"), max: 4 })
  return pool
}

afterAll(async () => {
  await pool?.end()
  pool = undefined
})

export interface Tx {
  /** Runs SQL as the database superuser (fixtures, inspecting state). */
  sql<R extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[]
  ): Promise<pg.QueryResult<R>>
  /** Runs SQL as an API role with Supabase-style JWT claims, exactly as PostgREST would. */
  as(actor: Actor): {
    query<R extends pg.QueryResultRow = pg.QueryResultRow>(
      text: string,
      params?: unknown[]
    ): Promise<pg.QueryResult<R>>
    /** Expects the statement to fail; returns the error. The transaction stays usable (savepoint). */
    fails(text: string, params?: unknown[]): Promise<Error & { code?: string }>
  }
  createUser(input: { email: string; fullName?: string }): Promise<string>
}

/** Runs `fn` in a transaction that is always rolled back, so tests never affect each other or the seed. */
export async function transaction(fn: (tx: Tx) => Promise<void>): Promise<void> {
  const client = await getPool().connect()

  const switchTo = async (actor: Actor | null) => {
    await client.query("reset role")
    const claims =
      actor === null
        ? ""
        : JSON.stringify(
            actor.role === "authenticated"
              ? { sub: actor.userId, role: actor.role }
              : { role: actor.role }
          )
    await client.query("select set_config('request.jwt.claims', $1, true)", [claims])
    if (actor) await client.query(`set local role ${actor.role}`)
  }

  const tx: Tx = {
    async sql(text, params) {
      await switchTo(null)
      return client.query(text, params)
    },
    as(actor) {
      return {
        async query(text, params) {
          await switchTo(actor)
          return client.query(text, params)
        },
        async fails(text, params) {
          await client.query("savepoint expected_failure")
          try {
            await switchTo(actor)
            await client.query(text, params)
          } catch (error) {
            await client.query("rollback to savepoint expected_failure")
            return error as Error & { code?: string }
          }
          await client.query("release savepoint expected_failure")
          throw new Error(`Expected statement to fail but it succeeded: ${text}`)
        },
      }
    },
    async createUser({ email, fullName }) {
      await switchTo(null)
      const { rows } = await client.query<{ id: string }>(
        `insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at)
         values (gen_random_uuid(), 'authenticated', 'authenticated', $1, $2, now(), now())
         returning id`,
        [email, JSON.stringify(fullName ? { full_name: fullName } : {})]
      )
      return rows[0].id
    },
  }

  try {
    await client.query("begin")
    await fn(tx)
  } finally {
    await client.query("rollback").catch(() => undefined)
    client.release()
  }
}

/** Postgres error codes used in assertions. */
export const PG = {
  insufficientPrivilege: "42501",
  uniqueViolation: "23505",
  checkViolation: "23514",
  foreignKeyViolation: "23503",
  notNullViolation: "23502",
  invalidParameterValue: "22023",
} as const
