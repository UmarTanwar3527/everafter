import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { Container } from "@/components/layout/container"
import { Button } from "@/components/ui/button"

export function CtaBand({
  title = "Ready to create your wishlist?",
  description = "Set up your wedding page in minutes and share it with everyone you love.",
}: {
  title?: string
  description?: string
}) {
  return (
    <section className="bg-espresso py-20 text-warm-white sm:py-24">
      <Container className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
        <div className="flex max-w-2xl flex-col gap-3">
          <h2 className="text-3xl leading-tight text-warm-white sm:text-4xl">{title}</h2>
          <p className="text-lg text-warm-white/80">{description}</p>
        </div>
        <Button asChild size="lg" variant="light">
          <Link href="/register">
            Create Your Wishlist
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </Button>
      </Container>
    </section>
  )
}
