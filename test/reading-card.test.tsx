import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { ReadingCard } from "../registry/base-nova/ui/reading-card"

afterEach(cleanup)

describe("ReadingCard", () => {
  it("renders a reading-card slot with the article's theme surface", () => {
    render(<ReadingCard>Article body</ReadingCard>)
    const card = screen.getByText("Article body")
    expect(card.getAttribute("data-slot")).toBe("reading-card")
    const classes = card.getAttribute("class") ?? ""
    expect(classes).toContain("reading-card")
    expect(classes).toContain("bg-background")
    expect(classes).toContain("text-foreground")
    expect(classes).toContain("border")
  })

  it("keeps the top padding equal to the side padding at both breakpoints", () => {
    render(<ReadingCard>Article body</ReadingCard>)
    const classes = screen.getByText("Article body").getAttribute("class") ?? ""
    expect(classes).toContain("px-4")
    expect(classes).toContain("pt-4")
    expect(classes).toContain("sm:px-6")
    expect(classes).toContain("sm:pt-6")
    expect(classes).not.toMatch(/(?<![-\w])py-\d/)
  })

  it("merges a caller's className and passes props through", () => {
    render(
      <ReadingCard className="mt-4" aria-label="Reading">
        Article body
      </ReadingCard>,
    )
    const card = screen.getByLabelText("Reading")
    expect(card.getAttribute("class")).toContain("mt-4")
    expect(card.getAttribute("class")).toContain("reading-card")
  })
})
