import { GiftIcon, SparklesIcon } from "lucide-react"

/** Shown in place of a photo when a couple hasn't added one. Decorative only. */
export function CardImagePlaceholder({ kind }: { kind: "dream" | "gift" }) {
  const Icon = kind === "gift" ? GiftIcon : SparklesIcon
  return (
    <div
      aria-hidden="true"
      className="flex size-full items-center justify-center bg-gradient-to-br from-champagne-soft via-champagne to-champagne-soft"
    >
      <Icon className="size-10 text-rosewood/70" strokeWidth={1.25} />
    </div>
  )
}
