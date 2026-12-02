import { vi } from "vitest"

/**
 * Minimal stand-in for the Supabase client used by service unit tests. It records every query
 * (table, operation, payload, filters) and answers with whatever `respond` returns, so tests can
 * assert both the business decision and the exact write that was attempted.
 */

export interface RecordedQuery {
  table: string
  op: "select" | "insert" | "update" | "delete" | "upsert"
  payload?: unknown
  columns?: string
  options?: unknown
  filters: [string, string, unknown][]
}

export interface FakeResult {
  data?: unknown
  error?: { code?: string; message?: string } | null
  count?: number | null
}

type Responder = (query: RecordedQuery) => FakeResult | undefined
type RpcResponder = (name: string, args: unknown) => FakeResult | undefined

export function createFakeDb({
  from: respond = () => undefined,
  rpc: respondRpc = () => undefined,
}: { from?: Responder; rpc?: RpcResponder } = {}) {
  const queries: RecordedQuery[] = []
  const rpcCalls: { name: string; args: unknown }[] = []

  const settle = (result: FakeResult | undefined) =>
    Promise.resolve({ data: null, error: null, count: null, ...result })

  function from(table: string) {
    const query: RecordedQuery = { table, op: "select", filters: [] }
    const run = () => {
      queries.push(query)
      return settle(respond(query))
    }
    const builder = {
      select(columns?: string, options?: unknown) {
        if (query.op === "select") {
          query.columns = columns
          query.options = options
        }
        return builder
      },
      insert(payload: unknown) {
        query.op = "insert"
        query.payload = payload
        return builder
      },
      update(payload: unknown) {
        query.op = "update"
        query.payload = payload
        return builder
      },
      delete() {
        query.op = "delete"
        return builder
      },
      upsert(payload: unknown, options?: unknown) {
        query.op = "upsert"
        query.payload = payload
        query.options = options
        return builder
      },
      eq(column: string, value: unknown) {
        query.filters.push(["eq", column, value])
        return builder
      },
      neq(column: string, value: unknown) {
        query.filters.push(["neq", column, value])
        return builder
      },
      in(column: string, value: unknown) {
        query.filters.push(["in", column, value])
        return builder
      },
      lt(column: string, value: unknown) {
        query.filters.push(["lt", column, value])
        return builder
      },
      gt(column: string, value: unknown) {
        query.filters.push(["gt", column, value])
        return builder
      },
      not(column: string, operator: string, value: unknown) {
        query.filters.push(["not", column, [operator, value]])
        return builder
      },
      order: () => builder,
      limit: () => builder,
      range: () => builder,
      single: run,
      maybeSingle: run,
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        run().then(resolve, reject),
    }
    return builder
  }

  function rpc(name: string, args: unknown) {
    rpcCalls.push({ name, args })
    const run = () => settle(respondRpc(name, args))
    return {
      maybeSingle: run,
      single: run,
      then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
        run().then(resolve, reject),
    }
  }

  const bucket = {
    upload: vi.fn(async () => ({ data: { path: "" }, error: null })),
    remove: vi.fn(async () => ({ data: [], error: null })),
  }
  const storage = { from: vi.fn(() => bucket) }

  return { db: { from, rpc, storage }, queries, rpcCalls, bucket }
}

export const WEDDING_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
export const OTHER_WEDDING_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
export const USER_ID = "11111111-1111-4111-8111-111111111111"
export const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333"
export const FILE_ID = "c0ffee00-0000-4000-8000-000000000001"
