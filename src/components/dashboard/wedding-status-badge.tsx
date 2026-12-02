import { Badge } from "@/components/ui/badge"
import { isWeddingLive, type Wedding } from "@/features/weddings/types"

/** Live / Draft / Suspended status of a wedding page. */
export function WeddingStatusBadge({
  wedding,
}: {
  wedding: Pick<Wedding, "status" | "isPublic" | "suspendedAt">
}) {
  if (wedding.suspendedAt) return <Badge variant="destructive">Suspended</Badge>
  if (isWeddingLive(wedding)) return <Badge variant="success">Live</Badge>
  return <Badge variant="outline">Draft — not visible to guests</Badge>
}
