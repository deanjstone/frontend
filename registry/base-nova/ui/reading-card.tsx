import * as React from "react"

import { cn } from "cn"

// The sheet an article is read on. The reading theme on the root paints its colours; the card
// keeps the top and side padding equal so the first line never sits further in than the sides.
function ReadingCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="reading-card"
      className={cn(
        "reading-card max-w-none rounded-lg border border-border bg-background px-4 pt-4 pb-6 leading-[1.75] text-foreground sm:px-6 sm:pt-6",
        className,
      )}
      {...props}
    />
  )
}

export { ReadingCard }
