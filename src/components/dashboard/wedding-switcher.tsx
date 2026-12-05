"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeftRightIcon, CheckIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ROLE_LABELS } from "@/features/members/schemas"
import { switchWeddingAction } from "@/features/members/actions"
import type { MemberRole } from "@/features/weddings/types"

export interface SwitcherWedding {
  weddingId: string
  title: string
  role: MemberRole
}

/** Shown only to people who belong to more than one wedding page. */
export function WeddingSwitcher({
  weddings,
  currentWeddingId,
}: {
  weddings: SwitcherWedding[]
  currentWeddingId: string
}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function choose(weddingId: string) {
    if (weddingId === currentWeddingId) return
    setError(null)
    startTransition(async () => {
      const result = await switchWeddingAction(weddingId)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      router.push("/dashboard")
    })
  }

  return (
    <div className="grid gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" disabled={pending} className="w-full justify-start">
            <ArrowLeftRightIcon aria-hidden="true" />
            {pending ? "Switching…" : "Switch wedding page"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Your wedding pages</DropdownMenuLabel>
          {weddings.map((wedding) => {
            const current = wedding.weddingId === currentWeddingId
            return (
              <DropdownMenuItem key={wedding.weddingId} onSelect={() => choose(wedding.weddingId)}>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="truncate">{wedding.title}</span>
                  <span className="text-xs text-muted-foreground">{ROLE_LABELS[wedding.role]}</span>
                </span>
                {current ? (
                  <>
                    <CheckIcon aria-hidden="true" />
                    <span className="sr-only">(current)</span>
                  </>
                ) : null}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
