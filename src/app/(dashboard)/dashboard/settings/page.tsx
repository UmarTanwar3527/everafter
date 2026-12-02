import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { LogOutIcon, ShieldCheckIcon } from "lucide-react"

import { AccountForm } from "@/components/dashboard/account-form"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { PasswordResetButton } from "@/components/dashboard/password-reset-button"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SlugForm } from "@/components/wedding/slug-form"
import { publicEnv } from "@/config/public-env"
import { signOutAction } from "@/features/auth/actions"
import { requireWedding } from "@/features/weddings/access"
import { canManagePublishing, isWeddingLive } from "@/features/weddings/types"

export const metadata: Metadata = { title: "Settings" }

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Settings"
        description="Your account and page address."
      />
      <Suspense fallback={<DashboardSkeleton rows={3} />}>
        <Settings />
      </Suspense>
    </>
  )
}

async function Settings() {
  const { wedding, role, user } = await requireWedding("/dashboard/settings")
  const canEditAddress = canManagePublishing(role)

  return (
    <div className="grid max-w-3xl gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Page address</h2>
          </CardTitle>
          <CardDescription>
            {canEditAddress
              ? "Choose the link guests use to open your page."
              : "Only the couple can change the page address."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SlugForm
            currentSlug={wedding.slug}
            baseUrl={`${publicEnv.appUrl.replace(/\/+$/, "")}/w/`}
            isLive={isWeddingLive(wedding)}
            disabled={!canEditAddress}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Account</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AccountForm defaultValues={{ fullName: user.fullName ?? "" }} email={user.email} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Password</h2>
          </CardTitle>
          <CardDescription>
            For your security we email you a link to choose a new password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordResetButton />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Privacy and sign out</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button asChild variant="outline">
            <Link href="/dashboard/settings/privacy">
              <ShieldCheckIcon aria-hidden="true" />
              Privacy settings
            </Link>
          </Button>
          <form action={signOutAction}>
            <Button type="submit" variant="ghost">
              <LogOutIcon aria-hidden="true" />
              Sign out
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
