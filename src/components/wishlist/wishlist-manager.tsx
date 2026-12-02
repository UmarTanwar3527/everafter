"use client"

import { useOptimistic, useState, useTransition } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CircleCheckIcon,
  EllipsisVerticalIcon,
  EyeOffIcon,
  PauseIcon,
  PencilIcon,
  PlayIcon,
  Trash2Icon,
  Undo2Icon,
} from "lucide-react"

import { ConfirmDialog } from "@/components/dashboard/confirm-dialog"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ItemFundingSummary } from "@/components/wishlist/item-funding-summary"
import { ItemThumbnail } from "@/components/wishlist/item-thumbnail"
import {
  removeWishlistItemAction,
  reorderWishlistAction,
  setWishlistItemStatusAction,
} from "@/features/wishlist/actions"
import {
  isFundable,
  STATUS_LABELS,
  type DashboardItem,
  type ItemStatus,
} from "@/features/wishlist/types"
import { formatINR } from "@/lib/money"

type Pending = { kind: "archive" | "delete"; item: DashboardItem } | null

function moveItem(ids: string[], index: number, offset: -1 | 1): string[] {
  const next = [...ids]
  const target = index + offset
  if (target < 0 || target >= next.length) return ids
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** The couple's wishlist: reorder, edit, pause, complete, archive, delete. */
export function WishlistManager({ items }: { items: DashboardItem[] }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<Pending>(null)

  const current = items.filter((item) => item.status !== "archived")
  const archived = items.filter((item) => item.status === "archived")
  const serverOrder = current.map((item) => item.id)
  const [order, setOptimisticOrder] = useOptimistic(serverOrder)
  const byId = new Map(items.map((item) => [item.id, item]))
  const ordered = order
    .map((id) => byId.get(id))
    .filter((item): item is DashboardItem => Boolean(item))

  function run(
    action: () => Promise<{ ok: boolean; error?: { message: string } }>,
    done?: () => void
  ) {
    setError(null)
    setNotice(null)
    startTransition(async () => {
      const result = await action()
      if (!result.ok) setError(result.error?.message ?? "Something went wrong. Please try again.")
      done?.()
    })
  }

  function move(index: number, offset: -1 | 1) {
    const next = moveItem(order, index, offset)
    if (next === order) return
    setError(null)
    setNotice(null)
    startTransition(async () => {
      setOptimisticOrder(next)
      const result = await reorderWishlistAction(next)
      if (!result.ok) setError(result.error.message)
    })
  }

  function setStatus(item: DashboardItem, status: ItemStatus) {
    run(() => setWishlistItemStatusAction(item.id, status))
  }

  function confirmRemoval() {
    if (!confirming) return
    const { item, kind } = confirming
    setError(null)
    setNotice(null)
    startTransition(async () => {
      if (kind === "archive") {
        const result = await setWishlistItemStatusAction(item.id, "archived")
        if (!result.ok) setError(result.error.message)
        else setNotice(`“${item.title}” was archived. You can restore it below.`)
      } else {
        const result = await removeWishlistItemAction(item.id)
        if (!result.ok) setError(result.error.message)
        else if (result.data.outcome === "archived") {
          setNotice(
            `“${item.title}” has contributions or a reservation, so it was archived instead of deleted.`
          )
        } else setNotice(`“${item.title}” was deleted.`)
      }
      setConfirming(null)
    })
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <div aria-live="polite" className="grid gap-3 empty:hidden">
        {error ? (
          <Alert variant="error" title="That didn't work">
            {error}
          </Alert>
        ) : null}
        {notice ? <Alert variant="success">{notice}</Alert> : null}
      </div>

      <ol className="grid grid-cols-1 gap-3" aria-label="Wishlist items in display order">
        {ordered.map((item, index) => (
          <li
            key={item.id}
            className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft sm:flex-row sm:items-center sm:p-5"
          >
            <div className="flex min-w-0 flex-1 items-start gap-4">
              <ItemThumbnail imageUrl={item.imageUrl} itemType={item.itemType} />
              <div className="grid min-w-0 grid-cols-1 gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="max-w-full min-w-0 truncate font-heading text-lg leading-tight">
                    {item.title}
                  </p>
                  <Badge variant="soft">{item.itemType === "cash" ? "Cash dream" : "Gift"}</Badge>
                  {item.status !== "active" ? (
                    <Badge variant={item.status === "completed" ? "success" : "outline"}>
                      {STATUS_LABELS[item.status]}
                    </Badge>
                  ) : null}
                  {!item.isPublic ? (
                    <Badge variant="outline">
                      <EyeOffIcon aria-hidden="true" />
                      Hidden
                    </Badge>
                  ) : null}
                </div>
                <ItemFundingSummary item={item} />
              </div>
            </div>

            <div className="flex items-center gap-1 self-end sm:self-center">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => move(index, -1)}
                disabled={index === 0 || isPending}
                aria-label={`Move “${item.title}” up`}
              >
                <ArrowUpIcon aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => move(index, 1)}
                disabled={index === ordered.length - 1 || isPending}
                aria-label={`Move “${item.title}” down`}
              >
                <ArrowDownIcon aria-hidden="true" />
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={`/dashboard/wishlist/${item.id}/edit`}>
                  <PencilIcon aria-hidden="true" />
                  Edit
                </Link>
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`More actions for “${item.title}”`}
                    disabled={isPending}
                  >
                    <EllipsisVerticalIcon aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {item.status === "active" ? (
                    <DropdownMenuItem onSelect={() => setStatus(item, "inactive")}>
                      <PauseIcon aria-hidden="true" />
                      Pause
                    </DropdownMenuItem>
                  ) : null}
                  {item.status === "inactive" || item.status === "completed" ? (
                    <DropdownMenuItem onSelect={() => setStatus(item, "active")}>
                      <PlayIcon aria-hidden="true" />
                      {item.status === "completed" ? "Reopen" : "Activate"}
                    </DropdownMenuItem>
                  ) : null}
                  {item.status !== "completed" ? (
                    <DropdownMenuItem onSelect={() => setStatus(item, "completed")}>
                      <CircleCheckIcon aria-hidden="true" />
                      Mark as completed
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setConfirming({ kind: "archive", item })}>
                    <ArchiveIcon aria-hidden="true" />
                    Archive
                  </DropdownMenuItem>
                  {item.hasHistory ? null : (
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={() => setConfirming({ kind: "delete", item })}
                    >
                      <Trash2Icon aria-hidden="true" />
                      Delete
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </li>
        ))}
      </ol>

      {archived.length > 0 ? (
        <details className="group rounded-2xl border border-border bg-warm-white/60 p-5">
          <summary className="cursor-pointer font-medium">
            Archived ({archived.length})
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              Hidden from your page; records are kept.
            </span>
          </summary>
          <ul className="mt-4 grid grid-cols-1 gap-3">
            {archived.map((item) => (
              <li key={item.id} className="flex items-center gap-4">
                <ItemThumbnail
                  imageUrl={item.imageUrl}
                  itemType={item.itemType}
                  className="size-12 sm:size-12"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.title}</p>
                  {isFundable(item) && item.raisedAmount > 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {formatINR(item.raisedAmount)} received
                    </p>
                  ) : null}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setStatus(item, "inactive")}
                >
                  <Undo2Icon aria-hidden="true" />
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => (open ? undefined : setConfirming(null))}
        title={confirming?.kind === "delete" ? "Delete this item?" : "Archive this item?"}
        description={
          confirming?.kind === "delete" ? (
            <p>
              “{confirming.item.title}” will be removed permanently. This can&rsquo;t be undone.
            </p>
          ) : (
            <>
              <p>“{confirming?.item.title}” will be hidden from your page and your main list.</p>
              <p>
                Any contributions or reservations stay in your records. You can restore it later.
              </p>
            </>
          )
        }
        confirmLabel={confirming?.kind === "delete" ? "Delete" : "Archive"}
        pendingLabel={confirming?.kind === "delete" ? "Deleting…" : "Archiving…"}
        variant={confirming?.kind === "delete" ? "destructive" : "default"}
        pending={isPending}
        onConfirm={confirmRemoval}
      />
    </div>
  )
}
