import Link from "next/link"
import { cn } from "cn"

interface WordmarkProps {
  className?: string
  /** Light version for dark/photographic backgrounds. */
  tone?: "default" | "light"
  /** Render as plain text (no link), e.g. inside emails or images. */
  asText?: boolean
  onClick?: () => void
}

/** Typographic EverAfter logo: Playfair "Ever" + Cormorant italic "After". */
export function Wordmark({ className, tone = "default", asText = false, onClick }: WordmarkProps) {
  const content = (
    <span
      className={cn(
        "inline-flex items-baseline font-heading text-[1.65rem] leading-none tracking-tight",
        tone === "light" ? "text-warm-white" : "text-espresso",
        className
      )}
    >
      Ever
      <span
        className={cn(
          "font-editorial text-[1.15em] font-medium italic",
          tone === "light" ? "text-champagne" : "text-rosewood"
        )}
      >
        After
      </span>
    </span>
  )

  if (asText) return content

  return (
    <Link href="/" aria-label="EverAfter — home" className="rounded-md" onClick={onClick}>
      {content}
    </Link>
  )
}
