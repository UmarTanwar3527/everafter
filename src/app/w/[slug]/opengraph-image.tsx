import { readFile } from "node:fs/promises"
import path from "node:path"

import { ImageResponse } from "next/og"

import { getPublicWeddingView } from "@/features/weddings/public-queries"
import { isValidSlug } from "@/features/weddings/slug"
import { coupleNames } from "@/features/weddings/types"
import { formatWeddingDate } from "@/lib/dates"

/**
 * The card shown when a wedding link is shared on WhatsApp and social apps: the couple's names, date
 * and city (only if shown on their page), in EverAfter's typography. Uses no photos, so it is fast and
 * reveals nothing beyond the public page. Unknown or private pages get a generic EverAfter card.
 */

export const alt = "A wedding page on EverAfter"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const fontsDir = path.join(process.cwd(), "src/assets/fonts")

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const normalised = slug.trim().toLowerCase()
  const view = isValidSlug(normalised) ? await getPublicWeddingView(normalised) : null

  const [playfair, playfairItalic, inter] = await Promise.all([
    readFile(path.join(fontsDir, "playfair-display-500.woff")),
    readFile(path.join(fontsDir, "playfair-display-500-italic.woff")),
    readFile(path.join(fontsDir, "inter-500.woff")),
  ])

  const names = view ? coupleNames(view.wedding) : null
  const date = view ? formatWeddingDate(view.wedding.weddingDate) : null
  const details = [date, view?.wedding.city].filter(Boolean).join("  ·  ")

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #2a211e 0%, #40332f 55%, #8a5a52 100%)",
        color: "#fffcf8",
        padding: "64px",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 28,
          border: "2px solid rgba(232, 217, 201, 0.45)",
          borderRadius: 28,
          display: "flex",
        }}
      />
      <div
        style={{
          fontFamily: "Inter",
          fontSize: 24,
          letterSpacing: 8,
          textTransform: "uppercase",
          color: "#e8d9c9",
          display: "flex",
        }}
      >
        {names ? "The wedding of" : "Wedding wishlists"}
      </div>
      <div
        style={{
          fontFamily: "Playfair Display",
          fontSize: names && names.length > 26 ? 76 : 96,
          lineHeight: 1.1,
          marginTop: 24,
          textAlign: "center",
          display: "flex",
        }}
      >
        {names ?? "EverAfter"}
      </div>
      {details ? (
        <div
          style={{
            fontFamily: "Inter",
            fontSize: 30,
            marginTop: 28,
            color: "#f1e8de",
            display: "flex",
          }}
        >
          {details}
        </div>
      ) : null}
      <div
        style={{
          fontFamily: "Playfair Display Italic",
          fontSize: 34,
          marginTop: 40,
          color: "#e8d9c9",
          display: "flex",
        }}
      >
        Make their dreams part of your blessings
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 56,
          fontFamily: "Playfair Display",
          fontSize: 30,
          letterSpacing: 1,
          display: "flex",
        }}
      >
        EverAfter
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Playfair Display", data: playfair, weight: 500, style: "normal" },
        { name: "Playfair Display Italic", data: playfairItalic, weight: 500, style: "italic" },
        { name: "Inter", data: inter, weight: 500, style: "normal" },
      ],
    }
  )
}
