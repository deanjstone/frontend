import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import axe from "axe-core"
import * as React from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { FilterRowChip } from "../registry/base-nova/blocks/filter-row"
import { FilterRow } from "../registry/base-nova/blocks/filter-row"

afterEach(cleanup)

const FILTERS: FilterRowChip[] = [
  { value: "all", label: "All" },
  { value: "bug", label: "Bug" },
  { value: "design", label: "Design" },
  { value: "ops", label: "Ops" },
]

// A host that owns the two values, as an app does, and records every change.
function Host({
  value = "all",
  search = "",
  onValueChange,
  onSearchChange,
}: {
  value?: string
  search?: string
  onValueChange?: (next: string) => void
  onSearchChange?: (next: string) => void
}) {
  const [filter, setFilter] = React.useState(value)
  const [text, setText] = React.useState(search)
  return (
    <FilterRow
      filters={FILTERS}
      value={filter}
      onValueChange={(next) => {
        onValueChange?.(next)
        setFilter(next)
      }}
      search={text}
      onSearchChange={(next) => {
        onSearchChange?.(next)
        setText(next)
      }}
    />
  )
}

const chips = () => screen.getByRole("list", { name: "Filters" }).querySelectorAll("li")
const chipButtons = () => screen.getByRole("list", { name: "Filters" }).querySelectorAll("button")

describe("FilterRow: chips", () => {
  it("lists one button per filter, marking the current one", () => {
    render(<Host value="bug" />)

    expect([...chipButtons()].map((button) => button.textContent)).toEqual(["All", "Bug", "Design", "Ops"])
    expect(screen.getByRole("button", { name: "Bug" }).getAttribute("aria-pressed")).toBe("true")
    expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("false")
  })

  it("offers the magnifier, not the field, while closed", () => {
    render(<Host />)

    expect(screen.getByRole("button", { name: "Search" })).toBeTruthy()
    expect(screen.queryByRole("searchbox")).toBeNull()
  })

  it("changes the current filter when a chip is picked", () => {
    const onValueChange = vi.fn()
    render(<Host onValueChange={onValueChange} />)

    fireEvent.click(screen.getByRole("button", { name: "Design" }))

    expect(onValueChange).toHaveBeenLastCalledWith("design")
    expect(screen.getByRole("button", { name: "Design" }).getAttribute("aria-pressed")).toBe("true")
  })

  it("gives the chip list an overflow class, so extra filters scroll in the row and the page does not", () => {
    render(<Host />)

    const list = screen.getByRole("list", { name: "Filters" })
    expect(list.className).toContain("overflow-x-auto")
    expect(list.className).toContain("overscroll-x-contain")
  })
})

describe("FilterRow: the collapsible search", () => {
  it("opens the field on the magnifier and moves focus into it", () => {
    render(<Host />)

    fireEvent.click(screen.getByRole("button", { name: "Search" }))

    const field = screen.getByRole("searchbox", { name: "Search" })
    expect(field).toBeTruthy()
    expect(document.activeElement).toBe(field)
    expect(screen.queryByRole("list", { name: "Filters" })).toBeNull()
  })

  it("types into the field through onSearchChange", () => {
    const onSearchChange = vi.fn()
    render(<Host onSearchChange={onSearchChange} />)

    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    fireEvent.change(screen.getByRole("searchbox", { name: "Search" }), { target: { value: "card" } })

    expect(onSearchChange).toHaveBeenLastCalledWith("card")
  })

  it("closes on the close button, returns to the chips and moves focus back to the magnifier", () => {
    render(<Host />)

    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    fireEvent.click(screen.getByRole("button", { name: "Close search" }))

    expect(screen.queryByRole("searchbox")).toBeNull()
    const magnifier = screen.getByRole("button", { name: "Search" })
    expect(screen.getByRole("list", { name: "Filters" })).toBeTruthy()
    expect(document.activeElement).toBe(magnifier)
  })

  it("closes on Escape the same way", () => {
    render(<Host />)

    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    fireEvent.keyDown(screen.getByRole("searchbox", { name: "Search" }), { key: "Escape" })

    expect(screen.queryByRole("searchbox")).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Search" }))
  })

  it("offers the field a way back: the close button, while the chips are gone", () => {
    render(<Host />)

    fireEvent.click(screen.getByRole("button", { name: "Search" }))

    expect(screen.getByRole("searchbox", { name: "Search" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Close search" })).toBeTruthy()
    expect(screen.queryByRole("list", { name: "Filters" })).toBeNull()
  })
})

describe("FilterRow: active search text stays visible", () => {
  it("shows the search text as a chip in the row when the field is closed", () => {
    render(<Host search="card" />)

    const list = screen.getByRole("list", { name: "Filters" })
    expect(screen.getByRole("button", { name: /card/ }).textContent).toContain("card")
    expect([...chips()][0].textContent).toContain("card")
  })

  it("reopens the field on that chip and puts focus in it", () => {
    render(<Host search="card" />)

    fireEvent.click(screen.getByRole("button", { name: /card/ }))

    const field = screen.getByRole("searchbox", { name: "Search" })
    expect((field as HTMLInputElement).value).toBe("card")
    expect(document.activeElement).toBe(field)
  })

  it("loses no chip to it: the filters still follow the search chip", () => {
    render(<Host search="card" />)

    expect([...chipButtons()].map((button) => button.textContent)).toEqual(["card", "All", "Bug", "Design", "Ops"])
  })
})

describe("FilterRow: touch sizes", () => {
  it("floors the chips, the magnifier and the field at 44px under a coarse pointer", () => {
    render(<Host />)

    expect(screen.getByRole("button", { name: "All" }).className).toContain("pointer-coarse:h-11")
    expect(screen.getByRole("button", { name: "All" }).className).toContain("pointer-coarse:text-base")
    expect(screen.getByRole("button", { name: "Search" }).className).toContain("pointer-coarse:size-11")

    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    expect(screen.getByRole("searchbox", { name: "Search" }).className).toContain("pointer-coarse:h-11")
  })
})

describe("FilterRow: words", () => {
  it("takes every visible string from `labels`, for an app not in English", () => {
    render(
      <FilterRow
        filters={FILTERS}
        value="all"
        onValueChange={() => {}}
        search=""
        onSearchChange={() => {}}
        labels={{ search: "Suchen", closeSearch: "Suche schließen", filters: "Filter" }}
      />,
    )

    expect(screen.getByRole("button", { name: "Suchen" })).toBeTruthy()
    expect(screen.getByRole("list", { name: "Filter" })).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "Suchen" }))
    expect(screen.getByRole("searchbox", { name: "Suchen" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Suche schließen" })).toBeTruthy()
  })
})

describe("FilterRow: accessibility", () => {
  it("has no axe violations while closed, with and without active search text", async () => {
    const { container } = render(<Host search="card" />)
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } })
    expect(results.violations.map((violation) => violation.id)).toEqual([])
    cleanup()
    const { container: empty } = render(<Host />)
    const bare = await axe.run(empty, { rules: { "color-contrast": { enabled: false } } })
    expect(bare.violations.map((violation) => violation.id)).toEqual([])
  })

  it("has no axe violations while the field is open", async () => {
    const { container } = render(<Host />)
    fireEvent.click(screen.getByRole("button", { name: "Search" }))
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } })
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })
})