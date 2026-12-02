import * as React from "react"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

import { inputClasses } from "@/components/ui/input"

/** A styled native <select>: fully accessible and works on every mobile keyboard without JavaScript. */
function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        data-slot="native-select"
        className={cn(inputClasses, "h-11 appearance-none pr-10", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
    </div>
  )
}

export { NativeSelect }
