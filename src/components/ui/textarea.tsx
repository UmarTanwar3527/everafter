import * as React from "react"
import { cn } from "cn"

import { inputClasses } from "@/components/ui/input"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        inputClasses,
        "flex field-sizing-content min-h-28 py-3 leading-relaxed",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
