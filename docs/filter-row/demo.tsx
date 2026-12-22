import * as React from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { FilterRow, type FilterRowChip } from "@/components/filter-row"

// ?theme=dark switches the page to the dark theme. The screenshots script loads it once per theme.
const params = new URLSearchParams(window.location.search)
document.documentElement.classList.toggle("dark", params.get("theme") === "dark")

type Issue = { id: string; title: string; label: string }

const ISSUES: Issue[] = [
  { id: "DS-1", title: "Fix the promotion card", label: "bug" },
  { id: "DS-2", title: "Dense issue and PR list row", label: "design" },
  { id: "DS-3", title: "Filter row with a collapsible search", label: "design" },
  { id: "DS-4", title: "Rotate the tailscale auth key", label: "ops" },
  { id: "DS-5", title: "Approve the deploy card on the phone", label: "ops" },
  { id: "DS-6", title: "Owner decision on the theme tokens", label: "design" },
  { id: "DS-7", title: "Retry the geometry gate screenshot", label: "bug" },
  { id: "DS-8", title: "Backlog triage across every repo", label: "ops" },
]

// Four filters fit the row at 390px; ?extra=1 adds three more, so the chips scroll sideways in the
// row and the page still does not.
const FILTERS: FilterRowChip[] = [
  { value: "all", label: "All" },
  { value: "bug", label: "Bug" },
  { value: "design", label: "Design" },
  { value: "ops", label: "Ops" },
]
const EXTRA: FilterRowChip[] = [
  { value: "w1", label: "Wave 1" },
  { value: "w2", label: "Wave 2" },
  { value: "later", label: "Later" },
]
const filters = params.get("extra") === "1" ? [...FILTERS, ...EXTRA] : FILTERS

function Demo() {
  const [value, setValue] = React.useState("all")
  const [search, setSearch] = React.useState("")
  const shown = ISSUES.filter(
    (issue) => (value === "all" || issue.label === value) && issue.title.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-4">
      <h1 className="text-lg font-semibold">Filter row</h1>
      <FilterRow filters={filters} value={value} onValueChange={setValue} search={search} onSearchChange={setSearch} />
      <p className="text-sm text-muted-foreground">
        <output data-testid="count">
          {shown.length} of {ISSUES.length}
        </output>{" "}
        issues
      </p>
      <ul data-testid="results" className="m-0 flex list-none flex-col divide-y divide-border p-0">
        {shown.map((issue) => (
          <li key={issue.id} className="flex min-w-0 items-center gap-3 py-2 text-sm">
            <span className="w-12 shrink-0 text-muted-foreground tabular-nums">{issue.id}</span>
            <span className="min-w-0 flex-1 truncate">{issue.title}</span>
            <span className="shrink-0 text-xs text-muted-foreground">{issue.label}</span>
          </li>
        ))}
      </ul>
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<Demo />)