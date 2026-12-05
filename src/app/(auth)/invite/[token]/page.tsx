import type { Metadata, Route } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"

import { AuthHeading } from "@/components/auth/auth-heading"
import { AcceptInvitationButton } from "@/components/members/accept-invitation-button"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { getCurrentProfile } from "@/features/auth/session"
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/features/members/schemas"
import { getInvitation, invitationPath, type InvitationView } from "@/features/members/service"
import { coupleNames } from "@/features/weddings/types"
import { formatShortDate } from "@/lib/dates"
import { isSupabaseConfigured } from "@/lib/supabase/config"
import { createSupabaseServerClient } from "@/lib/supabase/server"

export const metadata: Metadata = {
  title: "Wedding page invitation",
  robots: { index: false, follow: false },
  // The link itself is the secret: never send it to another site.
  referrer: "no-referrer",
}

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading your invitation…</p>}>
      <Invitation params={params} />
    </Suspense>
  )
}

async function Invitation({ params }: { params: PageProps<"/invite/[token]">["params"] }) {
  const { token } = await params
  if (!isSupabaseConfigured()) {
    return (
      <AuthHeading
        title="Invitations open soon"
        description="We're connecting our secure sign-in service. Please open this link again later."
      />
    )
  }

  const invitation = await getInvitation(await createSupabaseServerClient(), token)
  if (!invitation) notFound()
  const profile = await getCurrentProfile()
  const names = coupleNames(invitation)

  if (invitation.status !== "pending") {
    return <ClosedInvitation invitation={invitation} names={names} signedIn={Boolean(profile)} />
  }

  const returnHere = encodeURIComponent(invitationPath(token))
  const signedInAs = profile?.email?.toLowerCase() ?? null

  return (
    <>
      <AuthHeading
        title="You're invited to help"
        description={
          <>
            {invitation.inviterName ?? "Someone"} invited you to help manage{" "}
            <strong className="text-foreground">{names}</strong>&rsquo;s wedding page on EverAfter.
          </>
        }
      />
      <dl className="mb-8 grid gap-3 rounded-2xl border border-border bg-card p-5 text-sm shadow-soft">
        <div className="grid gap-1">
          <dt className="text-muted-foreground">Your role</dt>
          <dd>
            <span className="font-medium">{ROLE_LABELS[invitation.role]}</span> —{" "}
            {ROLE_DESCRIPTIONS[invitation.role]}
          </dd>
        </div>
        <div className="grid gap-1">
          <dt className="text-muted-foreground">Invitation for</dt>
          <dd className="font-medium break-all">{invitation.email}</dd>
        </div>
        <div className="grid gap-1">
          <dt className="text-muted-foreground">Link valid until</dt>
          <dd>{formatShortDate(invitation.expiresAt)}</dd>
        </div>
      </dl>

      {!profile ? (
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            Sign in, or create a free account, with {invitation.email} to accept.
          </p>
          <Button asChild size="lg">
            <Link href={`/login?next=${returnHere}` as Route}>Sign in to accept</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={`/register?next=${returnHere}` as Route}>Create an account</Link>
          </Button>
        </div>
      ) : profile.status !== "active" ? (
        <Alert variant="error" title="This account is suspended">
          Please contact support before accepting invitations.
        </Alert>
      ) : signedInAs !== invitation.email ? (
        <div className="grid gap-4">
          <Alert variant="warning" title="You're signed in with a different email">
            You&rsquo;re signed in as <strong>{profile.email}</strong>, but this invitation is for{" "}
            <strong>{invitation.email}</strong>. Sign in with that email to accept.
          </Alert>
          <Button asChild size="lg" variant="outline">
            <Link href={`/login?next=${returnHere}` as Route}>Sign in with another account</Link>
          </Button>
        </div>
      ) : (
        <AcceptInvitationButton token={token} />
      )}
    </>
  )
}

function ClosedInvitation({
  invitation,
  names,
  signedIn,
}: {
  invitation: InvitationView
  names: string
  signedIn: boolean
}) {
  const messages = {
    accepted: {
      title: "This invitation has been accepted",
      body: `If you accepted it, you can manage ${names}'s wedding page from your dashboard.`,
    },
    expired: {
      title: "This invitation has expired",
      body: `Invitation links work for 7 days. Ask ${invitation.inviterName ?? "the couple"} to invite you again.`,
    },
    revoked: {
      title: "This invitation was cancelled",
      body: `Ask ${invitation.inviterName ?? "the couple"} to invite you again if you still need access.`,
    },
  } as const
  const message = messages[invitation.status === "pending" ? "revoked" : invitation.status]
  return (
    <>
      <AuthHeading title={message.title} description={message.body} />
      <Button asChild variant="outline">
        <Link href={signedIn ? "/dashboard" : "/"}>
          {signedIn ? "Go to your dashboard" : "Back to EverAfter"}
        </Link>
      </Button>
    </>
  )
}
