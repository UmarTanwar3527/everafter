import { Container } from "@/components/layout/container"
import { PageIntro } from "@/components/marketing/page-intro"
import { Alert } from "@/components/ui/alert"

export interface LegalSection {
  id: string
  title: string
  paragraphs: string[]
  list?: string[]
}

/**
 * Layout for legal pages. Both documents are DRAFTS that describe the intended practices of the
 * platform; they must be reviewed and approved by qualified counsel before launch.
 */
export function LegalDocument({
  title,
  description,
  sections,
}: {
  title: string
  description: string
  sections: LegalSection[]
}) {
  return (
    <>
      <PageIntro eyebrow="Legal" title={title} description={description} />
      <Container size="narrow" className="py-16 sm:py-20">
        <Alert variant="warning" title="Draft — pending legal review">
          This document is a working draft that describes how EverAfter is designed to operate. It
          is not yet in effect and will be finalised by our legal advisers before EverAfter accepts
          accounts or payments.
        </Alert>

        <nav
          aria-label="On this page"
          className="mt-12 rounded-2xl border border-border bg-warm-white p-6"
        >
          <p className="mb-3 text-sm font-semibold">On this page</p>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-muted-foreground sm:grid-cols-2">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="hover:text-espresso hover:underline">
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-12 grid gap-12">
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-title`}
              className="scroll-mt-24"
            >
              <h2 id={`${section.id}-title`} className="mb-4 text-2xl sm:text-3xl">
                {index + 1}. {section.title}
              </h2>
              <div className="grid gap-4 leading-relaxed text-muted-foreground">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.list ? (
                  <ul className="grid list-disc gap-2 pl-5">
                    {section.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </Container>
    </>
  )
}
