import "server-only"

import { after } from "next/server"

/**
 * Runs side effects (emails, analytics) after the response is sent. Failures are logged and swallowed:
 * a notification problem must never undo or block a payment, reservation or other committed change.
 * Outside a request (scripts, tests) the task simply runs in the background.
 */
export function runAfterResponse(label: string, task: () => Promise<unknown>): void {
  const safely = async () => {
    try {
      await task()
    } catch (error) {
      console.error(`[background] ${label} failed`, {
        name: error instanceof Error ? error.name : "unknown",
      })
    }
  }
  try {
    after(safely)
  } catch {
    void safely()
  }
}
