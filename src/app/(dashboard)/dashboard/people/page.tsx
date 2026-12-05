import type { Metadata } from "next"
import { Suspense } from "react"

import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { PageHeader } from "@/components/dashboard/page-header"
import { CopyLinkField } from "@/components/members/copy-link-field"
import { InviteForm } from "@/components/members/invite-form"
import {
  LeaveWeddingButton,
  RemoveMemberButton,
  RevokeInvitationButton,
} from "@/components/members/team-controls"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getWeddingTeam } from "@/features/members/queries"
import { MAX_WEDDING_PEOPLE, ROLE_LABELS } from "@/features/members/schemas"
import { invitationUrl } from "@/features/members/service"
import { requireWedding } from "@/features/weddings/access"
import { weddingDisplayTitle } from "@/features/weddings/types"
import { formatShortDate } from "@/lib/dates"

export const metadata: Metadata = { title: "People" }

export default function PeoplePage() {
  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Who can manage this page"
        description="Invite your partner, family or a wedding planner to help with your page and wishlist."
      />
      <Suspense fallback={<DashboardSkeleton rows={3} />}>
        <People />
      </Suspense>
    </>
  )
}

async function People() {
  const { wedding, role, user } = await requireWedding("/dashboard/people")
  const team = await getWeddingTeam(wedding.id)
  const isOwner = role === "owner"
  const people = team.members.length + team.invitations.filter((item) => !item.expired).length

  return (
    <div className="grid max-w-3xl gap-6">
      {isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Invite someone</h2>
            </CardTitle>
            <CardDescription>
              They&rsquo;ll get a link to join. Up to {MAX_WEDDING_PEOPLE} people can manage a page,
              including open invitations ({people} so far).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InviteForm />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>People</h2>
          </CardTitle>
          <CardDescription>
            {isOwner
              ? "Partners can do everything except invite or remove people. Editors can change the page and wishlist but can't publish it."
              : "Only the person who created this page can invite or remove people."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid divide-y divide-border">
            {team.members.map((member) => {
              const name = member.name ?? member.email ?? "A member"
              return (
                <li
                  key={member.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="grid min-w-0 gap-1">
                    <p className="truncate font-medium">
                      {name}
                      {member.userId === user.id ? (
                        <span className="text-muted-foreground"> (you)</span>
                      ) : null}
                    </p>
                    {member.email && member.name ? (
                      <p className="truncate text-sm text-muted-foreground">{member.email}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={member.role === "owner" ? "default" : "soft"}>
                      {ROLE_LABELS[member.role]}
                    </Badge>
                    {isOwner && member.role !== "owner" ? (
                      <RemoveMemberButton memberId={member.id} name={name} />
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        </CardContent>
      </Card>

      {team.invitations.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Open invitations</h2>
            </CardTitle>
            <CardDescription>
              Each link works only for the email it was sent to.
              {isOwner ? " To send a fresh link, invite the same email again." : null}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid divide-y divide-border">
              {team.invitations.map((invitation) => (
                <li key={invitation.id} className="grid gap-3 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="grid min-w-0 gap-1">
                      <p className="truncate font-medium">{invitation.email}</p>
                      <p className="text-sm text-muted-foreground">
                        {ROLE_LABELS[invitation.role]} ·{" "}
                        {invitation.expired
                          ? "Expired"
                          : `Link valid until ${formatShortDate(invitation.expiresAt)}`}
                      </p>
                    </div>
                    {isOwner ? (
                      <RevokeInvitationButton
                        invitationId={invitation.id}
                        email={invitation.email}
                      />
                    ) : null}
                  </div>
                  {isOwner && !invitation.expired ? (
                    <CopyLinkField
                      url={invitationUrl(invitation.id)}
                      label={`Invitation link for ${invitation.email}`}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {!isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Leave</h2>
            </CardTitle>
            <CardDescription>
              Stop managing {weddingDisplayTitle(wedding)}. Your own account stays open.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex">
            <LeaveWeddingButton weddingTitle={weddingDisplayTitle(wedding)} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
