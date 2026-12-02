import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

/**
 * The single button system for EverAfter. Do not create one-off button styles —
 * add a variant here instead (docs/DESIGN_SYSTEM.md).
 * Default height is 44px to meet mobile touch-target guidance.
 */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-medium tracking-wide whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-elegant outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-soft hover:bg-primary-hover",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklab,var(--champagne),var(--espresso)_8%)]",
        outline:
          "border-espresso/20 bg-transparent text-foreground hover:border-espresso/40 hover:bg-warm-white",
        ghost: "text-foreground hover:bg-accent",
        light: "bg-warm-white text-espresso shadow-soft hover:bg-ivory",
        "outline-light":
          "border-warm-white/60 bg-transparent text-warm-white hover:border-warm-white hover:bg-warm-white/10",
        destructive: "bg-destructive text-primary-foreground hover:bg-destructive/90",
        link: "h-auto rounded-none px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-4 text-sm",
        default: "h-11 px-6 text-sm",
        lg: "h-12 px-8 text-base",
        icon: "size-11",
        "icon-sm": "size-9",
      },
    },
    compoundVariants: [{ variant: "link", className: "h-auto px-0" }],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
