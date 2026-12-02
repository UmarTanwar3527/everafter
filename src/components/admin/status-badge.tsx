import { Badge } from "@/components/ui/badge"

type Variant = "success" | "outline" | "destructive" | "soft" | "default" | "test"

const VARIANTS: Record<string, Variant> = {
  paid: "success",
  captured: "success",
  processed: "success",
  active: "success",
  published: "success",
  purchased: "soft",
  reserved: "default",
  partially_refunded: "soft",
  refunded: "outline",
  pending: "outline",
  created: "outline",
  authorized: "default",
  reviewing: "default",
  open: "destructive",
  failed: "destructive",
  suspended: "destructive",
  expired: "outline",
  cancelled: "outline",
  dismissed: "outline",
  actioned: "success",
  draft: "outline",
  ignored: "outline",
  received: "outline",
  sent: "success",
  skipped: "outline",
}

/** Consistent colour for every status value shown in admin tables. */
export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={VARIANTS[status] ?? "outline"}>{status.replaceAll("_", " ")}</Badge>
}
