import { cleanup, render, screen, within } from "@testing-library/react"
import axe from "axe-core"
import { BookOpenIcon, HomeIcon } from "lucide-react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AppTileGrid, type AppTile } from "../registry/base-nova/blocks/app-tile-grid"
import { switcherApps } from "../registry/lib/links"

afterEach(cleanup)

const APPS: AppTile[] = [
  { id: "shell", name: "Shell", href: "https://myargus.cc/", description: "Portal, plans and the system map", icon: <HomeIcon />, current: true },
  { id: "reader", name: "Read", href: "https://myargus.cc/reader/", description: "Read-later & article library", icon: <BookOpenIcon /> },
  { id: "stockade", name: "Stockade", href: "https://stockade.myargus.cc/", description: "Household inventory" },
]

const links = () => screen.getAllByRole("link")

describe("AppTileGrid: tiles are links", () => {
  it("renders one link per app, carrying the icon, name and description", () => {
    render(<AppTileGrid apps={APPS} />)

    expect(links()).toHaveLength(3)
    const reader = screen.getByRole("link", { name: /Read/ })
    expect(reader.tagName).toBe("A")
    expect(reader.getAttribute("href")).toBe("https://myargus.cc/reader/")
    expect(reader.getAttribute("data-slot")).toBe("app-tile-grid-link")
    expect(within(reader).getByText("Read")).toBeTruthy()
    expect(within(reader).getByText("Read-later & article library")).toBeTruthy()
    expect(reader.querySelector('[data-slot="app-tile-grid-icon"] svg')).toBeTruthy()
  })

  it("falls back to a neutral icon when an app passes none, so every tile shows one", () => {
    render(<AppTileGrid apps={APPS} />)

    const stockade = screen.getByRole("link", { name: /Stockade/ })
    const icon = stockade.querySelector('[data-slot="app-tile-grid-icon"]')
    expect(icon?.getAttribute("aria-hidden")).toBe("true")
    expect(icon?.querySelector("svg")).toBeTruthy()
  })

  it("lets a link to another origin work as a normal link", () => {
    render(<AppTileGrid apps={APPS} />)

    const stockade = screen.getByRole("link", { name: /Stockade/ })
    expect(stockade.tagName).toBe("A")
    expect(stockade.getAttribute("href")).toBe("https://stockade.myargus.cc/")
    expect(stockade.getAttribute("target")).toBeNull()
    expect(stockade.hasAttribute("onclick")).toBe(false)
  })

  it("draws links through renderLink so an app's router can own navigation", () => {
    const renderLink = vi.fn(({ href, children, ...rest }) => (
      <a data-router="yes" href={`#${href}`} {...rest}>
        {children}
      </a>
    ))
    render(<AppTileGrid apps={APPS} renderLink={renderLink} />)

    expect(renderLink).toHaveBeenCalledTimes(3)
    expect(renderLink).toHaveBeenCalledWith(expect.objectContaining({ href: "https://stockade.myargus.cc/" }))
    expect(links()[0].getAttribute("data-router")).toBe("yes")
  })

  it("takes the list from the links registry as it is", () => {
    const apps = switcherApps("reader")
    render(<AppTileGrid apps={apps} />)

    expect(links()).toHaveLength(apps.length)
    expect(screen.getByRole("link", { name: /Stockade/ }).getAttribute("href")).toBe("https://stockade.myargus.cc/")
    expect(screen.getByRole("link", { name: /Read/ }).getAttribute("aria-current")).toBe("page")
    expect(screen.getByRole("link", { name: /myargus/ }).getAttribute("aria-current")).toBeNull()
  })
})

describe("AppTileGrid: layout classes", () => {
  it("is two columns on a phone and more on wider screens", () => {
    const { container } = render(<AppTileGrid apps={APPS} aria-label="Apps" />)

    const grid = screen.getByRole("list", { name: "Apps" })
    expect(grid.getAttribute("data-slot")).toBe("app-tile-grid")
    expect(grid.className).toContain("grid-cols-2")
    expect(grid.className).toContain("sm:grid-cols-3")
    expect(grid.className).toContain("lg:grid-cols-4")
    expect(grid.className).toContain("auto-rows-fr")
    expect(container.querySelectorAll('[data-slot="app-tile-grid-item"]')).toHaveLength(3)
  })

  it("clamps a long description to two lines and stretches the link to fill its tile", () => {
    render(<AppTileGrid apps={APPS} />)

    const descriptions = document.querySelectorAll('[data-slot="app-tile-grid-description"]')
    expect(descriptions).toHaveLength(3)
    for (const description of descriptions) {
      expect(description.className).toContain("line-clamp-2")
      expect(description.className).toContain("min-w-0")
    }
    for (const link of links()) {
      expect(link.className).toContain("h-full")
      expect(link.className).toContain("min-w-0")
    }
  })

  it("leaves out the description when an app has none", () => {
    render(<AppTileGrid apps={[{ id: "plain", name: "Plain", href: "https://example.com/" }]} />)

    expect(screen.queryByText(/description/i)).toBeNull()
    expect(document.querySelector('[data-slot="app-tile-grid-description"]')).toBeNull()
  })
})

describe("AppTileGrid: accessibility", () => {
  it("has no axe violations", async () => {
    const { container } = render(<AppTileGrid apps={APPS} aria-label="Apps" />)
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } })
    expect(results.violations.map((violation) => violation.id)).toEqual([])
  })
})
