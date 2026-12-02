"use client"

import { useId, useState } from "react"
import { CheckIcon, CopyIcon, MessageCircleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  weddingShareMessage,
  whatsappShareUrl,
  type ShareAudience,
} from "@/features/weddings/share"
import { track } from "@/lib/analytics/client"

/** Copy-link and WhatsApp sharing for a live wedding page (PROJECT_BRIEF §19). */
export function SharePanel({
  url,
  coupleNames,
  from = "couple",
}: {
  url: string
  coupleNames: string
  /** Whose voice the WhatsApp message is written in. */
  from?: ShareAudience
}) {
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const inputId = useId()

  async function copy() {
    track("wedding_link_shared", { channel: "copy_link", audience: from })
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setCopyFailed(false)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Clipboard access can be blocked (permissions, insecure context): let people copy by hand.
      setCopyFailed(true)
    }
  }

  return (
    <div className="grid gap-3">
      <label htmlFor={inputId} className="sr-only">
        {from === "couple" ? "Your wedding page link" : "Link to share"}
      </label>
      <Input
        id={inputId}
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="text-sm"
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="button" variant="outline" onClick={copy}>
          {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          {copied ? "Link copied" : "Copy link"}
        </Button>
        <Button asChild>
          <a
            href={whatsappShareUrl(weddingShareMessage({ coupleNames, url, from }))}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("wedding_link_shared", { channel: "whatsapp", audience: from })}
          >
            <MessageCircleIcon aria-hidden="true" />
            Share on WhatsApp
          </a>
        </Button>
      </div>
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {copyFailed ? "Copying isn't allowed here — select the link above and copy it." : ""}
      </p>
    </div>
  )
}
