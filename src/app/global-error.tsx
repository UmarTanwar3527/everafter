"use client"

import "./globals.css"

/** Last-resort boundary when the root layout itself fails. Must render its own <html> and <body>. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-IN">
      <body className="flex min-h-dvh items-center justify-center bg-background p-6 text-center text-foreground">
        <div className="flex max-w-md flex-col items-center gap-4">
          <h1 className="text-3xl">Something went wrong</h1>
          <p className="text-muted-foreground">
            EverAfter hit an unexpected problem. Please try again.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="h-11 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
