import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "group/badge inline-flex w-fit shrink-0 items-center justify-center gap-1.5 overflow-hidden rounded-full border border-transparent px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 [&>svg]:pointer-events-none [&>svg]:size-3.5!",
  {
    variants: {
      variant: {
        default: "bg-champagne text-espresso",
        soft: "bg-champagne-soft text-espresso",
        primary: "bg-primary text-primary-foreground",
        success: "bg-success-soft text-success",
        outline: "border-espresso/20 text-foreground",
        destructive: "bg-destructive/10 text-destructive",
        /** Marks demonstration content so it is never mistaken for real customer data. */
        sample:
          "border-dashed border-espresso/30 bg-warm-white/90 text-muted-foreground backdrop-blur-sm",
        /** Marks simulated/test transactions (Phase 5). */
        test: "border-dashed border-destructive/40 bg-destructive/5 text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
