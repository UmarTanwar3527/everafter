import * as React from "react"
import { cn } from "cn"

/** 16px text on mobile prevents iOS zoom on focus; 44px height for touch targets. */
const inputClasses =
  "w-full min-w-0 rounded-lg border border-input bg-warm-white px-4 text-base text-foreground transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-placeholder focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15 md:text-sm"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        inputClasses,
        "h-11 file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { Input, inputClasses }
