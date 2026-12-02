import type { Metadata } from "next"
import { Suspense } from "react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { Card, CardContent } from "@/components/ui/card"
import { PrivacyForm } from "@/components/wedding/privacy-form"
import { requireWedding } from "@/features/weddings/access"
import { paiseToRupeeInput } from "@/lib/validation/rupees"

export const metadata: Metadata = { title: "Privacy" }

export default function PrivacyPage() {
  return (
    <>
      <PageHeader
        eyebrow="Privacy"
        title="Privacy settings"
        description="Decide what guests see on your page. These settings apply everywhere guests can see your wedding."
      />
      <Suspense fallback={<DashboardSkeleton rows={4} />}>
        <Privacy />
      </Suspense>
    </>
  )
}

async function Privacy() {
  const { wedding } = await requireWedding("/dashboard/settings/privacy")
  return (
    <Card className="max-w-3xl">
      <CardContent>
        <PrivacyForm
          defaultValues={{
            ...wedding.privacy,
            minContribution: paiseToRupeeInput(wedding.minContribution),
            maxContribution: paiseToRupeeInput(wedding.maxContribution),
          }}
        />
      </CardContent>
    </Card>
  )
}
