/**
 * Branded, email-client-safe HTML (tables, inline styles, web-safe font fallbacks). Every piece of
 * user-supplied text passes through escapeHtml(); templates never interpolate raw HTML.
 */

const colours = {
  ivory: "#f8f4ef",
  warmWhite: "#fffcf8",
  champagne: "#e8d9c9",
  champagneSoft: "#f1e8de",
  rosewoodDeep: "#8a5a52",
  espresso: "#40332f",
  muted: "#6f6159",
  line: "#e6dcd2",
} as const

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

/** Content blocks templates are built from. Text is plain text (escaped when rendered). */
export type EmailBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "quote"; text: string; cite?: string }
  | { kind: "details"; rows: { label: string; value: string }[] }
  | { kind: "note"; text: string }

export interface EmailContent {
  subject: string
  /** Shown by inbox previews next to the subject. */
  preheader: string
  heading: string
  blocks: EmailBlock[]
  cta?: { label: string; url: string }
  /** Small print under the main card (why the recipient got this email). */
  footnote?: string
}

const serif = "'Playfair Display', Georgia, 'Times New Roman', serif"
const sans = "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"

function renderBlock(block: EmailBlock): string {
  switch (block.kind) {
    case "paragraph":
      return `<p style="margin:0 0 16px;font:16px/1.6 ${sans};color:${colours.espresso};">${escapeHtml(block.text)}</p>`
    case "quote":
      return `<blockquote style="margin:0 0 20px;padding:16px 20px;border-left:3px solid ${colours.champagne};background:${colours.ivory};border-radius:8px;font:italic 18px/1.5 ${serif};color:${colours.espresso};">&ldquo;${escapeHtml(block.text)}&rdquo;${
        block.cite
          ? `<br><span style="font:13px/1.6 ${sans};font-style:normal;color:${colours.muted};">— ${escapeHtml(block.cite)}</span>`
          : ""
      }</blockquote>`
    case "details":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:collapse;">${block.rows
        .map(
          (row) =>
            `<tr><td style="padding:10px 0;border-bottom:1px solid ${colours.line};font:14px/1.5 ${sans};color:${colours.muted};">${escapeHtml(row.label)}</td><td align="right" style="padding:10px 0;border-bottom:1px solid ${colours.line};font:600 14px/1.5 ${sans};color:${colours.espresso};">${escapeHtml(row.value)}</td></tr>`
        )
        .join("")}</table>`
    case "note":
      return `<p style="margin:0 0 16px;padding:12px 16px;background:${colours.champagneSoft};border-radius:8px;font:14px/1.6 ${sans};color:${colours.espresso};">${escapeHtml(block.text)}</p>`
  }
}

function blockText(block: EmailBlock): string {
  switch (block.kind) {
    case "paragraph":
    case "note":
      return block.text
    case "quote":
      return `"${block.text}"${block.cite ? ` — ${block.cite}` : ""}`
    case "details":
      return block.rows.map((row) => `${row.label}: ${row.value}`).join("\n")
  }
}

export function renderEmailHtml(content: EmailContent, appUrl: string): string {
  const cta = content.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td style="border-radius:999px;background:${colours.rosewoodDeep};"><a href="${escapeHtml(content.cta.url)}" style="display:inline-block;padding:14px 28px;font:600 15px/1 ${sans};color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(content.cta.label)}</a></td></tr></table>`
    : ""

  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${colours.ivory};">
<span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;">${escapeHtml(content.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colours.ivory};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td align="center" style="padding:0 0 24px;font:500 26px/1 ${serif};color:${colours.espresso};letter-spacing:0.5px;">EverAfter</td></tr>
<tr><td style="background:${colours.warmWhite};border:1px solid ${colours.line};border-radius:20px;padding:36px 32px;">
<h1 style="margin:0 0 20px;font:500 28px/1.25 ${serif};color:${colours.espresso};">${escapeHtml(content.heading)}</h1>
${content.blocks.map(renderBlock).join("\n")}
${cta}
</td></tr>
<tr><td align="center" style="padding:24px 8px 0;font:12px/1.6 ${sans};color:${colours.muted};">
${content.footnote ? `${escapeHtml(content.footnote)}<br>` : ""}
EverAfter · Make their dreams part of your blessings · <a href="${escapeHtml(appUrl)}" style="color:${colours.muted};">${escapeHtml(appUrl.replace(/^https?:\/\//, ""))}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

export function renderEmailText(content: EmailContent, appUrl: string): string {
  return [
    content.heading,
    "",
    ...content.blocks.map(blockText).flatMap((text) => [text, ""]),
    ...(content.cta ? [`${content.cta.label}: ${content.cta.url}`, ""] : []),
    ...(content.footnote ? [content.footnote, ""] : []),
    `EverAfter — ${appUrl}`,
  ].join("\n")
}
