"use client"

import * as React from "react"
import { SearchIcon, XIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type FilterRowChip = {
  /** The chip's value, what `onValueChange` hands back. */
  value: string
  /** What the person reads. */
  label: string
}

type FilterRowLabels = {
  /** The magnifier's name, and the field's. */
  search: string
  /** The field's close button. */
  closeSearch: string
  /** The chip list's name. */
  filters: string
}

const DEFAULT_LABELS: FilterRowLabels = {
  search: "Search",
  closeSearch: "Close search",
  filters: "Filters",
}

type FilterRowProps = Omit<React.ComponentProps<"div">, "children" | "onChange"> & {
  /** The chips, in order. Extra ones scroll sideways inside the row; the page does not. */
  filters: readonly FilterRowChip[]
  /** The current filter's value. */
  value: string
  onValueChange: (next: string) => void
  /** The search text, while the field is open and after it: closing the field keeps it visible as a chip. */
  search: string
  onSearchChange: (next: string) => void
  /** Every visible and spoken string, for an app not in English. */
  labels?: Partial<FilterRowLabels>
}

/**
 * One row of filter chips with a magnifier at its end. Pressing the magnifier swaps the chips for
 * the search field; closing the field returns to the chips, and text already typed shows as a chip
 * ahead of them, so active search text is never hidden without a visible sign. The row scrolls
 * sideways under its own overflow while the page does not.
 */
function FilterRow({
  filters,
  value,
  onValueChange,
  search,
  onSearchChange,
  labels: labelOverrides,
  className,
  ...props
}: FilterRowProps) {
  const labels = { ...DEFAULT_LABELS, ...labelOverrides }
  const [searchOpen, setSearchOpen] = React.useState(false)
  const magnifierRef = React.useRef<HTMLButtonElement>(null)
  const fieldRef = React.useRef<HTMLInputElement>(null)
  // Set on close, so the layout effect below focuses the magnifier once it is back in the row.
  const focusMagnifier = React.useRef(false)

  // Focus moves with the row: into the field on open, back to the magnifier on close. The magnifier
  // is only on the page while the chips are, so its focus lands from the effect that follows the
  // re-render, never from the close handler itself.
  React.useLayoutEffect(() => {
    if (searchOpen) fieldRef.current?.focus()
    else if (focusMagnifier.current) {
      focusMagnifier.current = false
      magnifierRef.current?.focus()
    }
  }, [searchOpen])

  const openSearch = () => setSearchOpen(true)
  const closeSearch = () => {
    focusMagnifier.current = true
    setSearchOpen(false)
  }

  if (searchOpen) {
    return (
      <div data-slot="filter-row" data-search="open" className={cn("flex min-w-0 items-center gap-2", className)} {...props}>
        <Input
          ref={fieldRef}
          type="search"
          aria-label={labels.search}
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeSearch()
          }}
          className="min-w-0 flex-1 pointer-coarse:h-11"
        />
        <Button
          variant="ghost"
          size="icon"
          aria-label={labels.closeSearch}
          onClick={closeSearch}
          className="pointer-coarse:size-11"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
    )
  }

  return (
    <div data-slot="filter-row" data-search="closed" className={cn("flex min-w-0 items-center gap-2", className)} {...props}>
      <ul
        aria-label={labels.filters}
        className="m-0 flex min-w-0 flex-1 list-none gap-2 overflow-x-auto overscroll-x-contain p-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {search !== "" ? (
          <li className="min-w-0 shrink-0">
            <Button
              variant="secondary"
              aria-label={`${labels.search}: ${search}`}
              onClick={openSearch}
              className="pointer-coarse:h-11 pointer-coarse:text-base"
            >
              <SearchIcon aria-hidden="true" data-icon="inline-start" />
              <span className="min-w-0 truncate">{search}</span>
            </Button>
          </li>
        ) : null}
        {filters.map((filter) => {
          const active = filter.value === value
          return (
            <li key={filter.value} className="min-w-0 shrink-0">
              <Button
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => onValueChange(filter.value)}
                className="pointer-coarse:h-11 pointer-coarse:text-base"
              >
                {filter.label}
              </Button>
            </li>
          )
        })}
      </ul>
      <Button
        ref={magnifierRef}
        variant="outline"
        size="icon"
        aria-label={labels.search}
        onClick={openSearch}
        className="pointer-coarse:size-11"
      >
        <SearchIcon aria-hidden="true" />
      </Button>
    </div>
  )
}

export { FilterRow }
export type { FilterRowChip, FilterRowLabels, FilterRowProps }