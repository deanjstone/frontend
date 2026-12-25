import { cleanup, render } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { StatusStrip, statusStripClass } from "../registry/base-nova/blocks/status-strip"

afterEach(cleanup)

describe("StatusStrip", () => {
  it("renders a decorative solid fixed strip over the status bar area", () => {
    const { container } = render(<StatusStrip />)
    const strip = container.querySelector<HTMLElement>("[data-slot=status-strip]")!

    expect(strip).toBeTruthy()
    expect(strip.getAttribute("aria-hidden")).toBe("true")
    expect(strip.className).toContain("fixed")
    expect(strip.className).toContain("inset-x-0")
    expect(strip.className).toContain("top-0")
    expect(strip.className).toContain("bg-background")
    expect(strip.className).toContain("pointer-events-none")
  })

  it("is over 10px tall at a zero inset and at small root text sizes", () => {
    expect(statusStripClass).toContain("h-[calc(env(safe-area-inset-top)+max(0.75rem,12px))]")
  })

  it("never uses a blur or a translucent fill", () => {
    expect(statusStripClass).not.toMatch(/backdrop|blur|\/\d+|bg-transparent/)
  })
})
