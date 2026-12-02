import Link from "next/link"
import { cacheLife } from "next/cache"

import { Wordmark } from "@/components/brand/wordmark"
import { Container } from "@/components/layout/container"
import { footerNav, siteConfig, socialLinks, type SocialPlatform } from "@/config/site"

const socialLabels: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  pinterest: "Pinterest",
  youtube: "YouTube",
}

/** The year is cached so the footer stays part of the static shell (Cache Components). */
async function CopyrightYear() {
  "use cache"
  cacheLife("days")
  return <>{new Date().getFullYear()}</>
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-warm-white">
      <Container className="grid gap-14 py-16 lg:grid-cols-[1.4fr_2fr] lg:py-20">
        <div className="flex max-w-sm flex-col gap-5">
          <Wordmark />
          <p className="font-editorial text-xl leading-snug text-espresso italic">
            {siteConfig.tagline}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {siteConfig.supportingTagline}
          </p>
          {siteConfig.supportEmail ? (
            <p className="text-sm text-muted-foreground">
              Support:{" "}
              <a
                href={`mailto:${siteConfig.supportEmail}`}
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                {siteConfig.supportEmail}
              </a>
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
          {footerNav.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="mb-4 font-sans text-xs font-semibold tracking-[0.2em] text-espresso uppercase">
                {group.title}
              </h2>
              <ul className="flex flex-col gap-3">
                {group.items.map((item) => (
                  <li key={item.href + item.label}>
                    <Link
                      href={item.href}
                      className="text-sm text-muted-foreground transition-colors hover:text-espresso"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          {socialLinks.length > 0 ? (
            <nav aria-label="Social media">
              <h2 className="mb-4 font-sans text-xs font-semibold tracking-[0.2em] text-espresso uppercase">
                Follow
              </h2>
              <ul className="flex flex-col gap-3">
                {socialLinks.map(({ platform, href }) => (
                  <li key={platform}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-muted-foreground transition-colors hover:text-espresso"
                    >
                      {socialLabels[platform]}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      </Container>

      <div className="border-t border-border">
        <Container className="flex flex-col gap-2 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <CopyrightYear /> EverAfter. All rights reserved.
          </p>
          <p>Made for Indian weddings · Prices in INR (₹)</p>
        </Container>
      </div>
    </footer>
  )
}
