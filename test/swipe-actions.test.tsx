import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { SwipeActions } from "../registry/base-nova/blocks/swipe-actions"

afterEach(cleanup)

const archive = { icon: <span aria-hidden>📦</span>, label: "Archive", handler: vi.fn() }
const remove = { icon: <span aria-hidden>🗑️</span>, label: "Delete", handler: vi.fn(), colour: "critical" as const }

// The card the consumer brings. card-list's own item is covered in test/card-list.test.tsx;
// this file proves the wrapper on a consumer's own card.
function Card({ onClick }: { onClick?: () => void }) {
  return (
    <div data-slot="own-card" className="min-h-11 w-full rounded-xl bg-card px-3 py-2 text-sm" onClick={onClick}>
      Rotate the deploy key
    </div>
  )
}

const swipe = (
  surface: HTMLElement,
  dx: number,
  { dy = 0, pointerType = "touch" } = {},
) => {
  const base = { pointerType, pointerId: 7, button: 0, clientX: 200, clientY: 100 }
  fireEvent.pointerDown(surface, base)
  if (Math.abs(dx) >= 8 || Math.abs(dy) >= 8) {
    fireEvent.pointerMove(surface, { ...base, clientX: 200 + dx, clientY: 100 + dy })
  }
  fireEvent.pointerUp(surface, { ...base, clientX: 200 + dx, clientY: 100 + dy })
}

const cardOf = () => document.querySelector("[data-slot=swipe-actions-card]") as HTMLElement

describe("SwipeActions", () => {
  it("renders the wrapped card, and one button per swipe direction, each with its label", () => {
    const { container } = render(
      <SwipeActions left={remove} right={archive}>
        <Card />
      </SwipeActions>,
    )

    expect(container.querySelector("[data-slot=own-card]")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Archive" })).toBeTruthy()
    const del = screen.getByRole("button", { name: "Delete" })
    // The left swipe's panel sits behind the card's right edge; the right swipe's, behind its left.
    expect(del.closest("[data-slot=swipe-actions-panel]")!.getAttribute("data-swipe")).toBe("left")
    expect(
      screen.getByRole("button", { name: "Archive" }).closest("[data-slot=swipe-actions-panel]")!.getAttribute("data-swipe"),
    ).toBe("right")
  })

  it("takes one action per side, and renders no button for a side without one", () => {
    render(
      <SwipeActions right={archive}>
        <Card />
      </SwipeActions>,
    )

    expect(screen.getByRole("button", { name: "Archive" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull()
  })

  it("colours each panel from the action's colour, defaulting to primary", () => {
    render(
      <SwipeActions left={remove} right={archive}>
        <Card />
      </SwipeActions>,
    )

    expect(screen.getByRole("button", { name: "Delete" }).className).toContain("bg-critical")
    expect(screen.getByRole("button", { name: "Archive" }).className).toContain("bg-primary")
  })

  describe("scroll and the browser's own gestures (frontend#316)", () => {
    it("keeps vertical panning for the page: touch-action allows pan-y and never claims the vertical axis", () => {
      const { container } = render(
        <SwipeActions right={archive}>
          <Card />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement

      expect(surface.className).toContain("touch-pan-y")

      // A mostly-vertical drag never becomes a swipe, whatever the horizontal slop.
      swipe(surface, 30, { dy: 120 })
      expect(archive.handler).not.toHaveBeenCalled()
      expect(cardOf().style.transform).toBe("")

      // A pointer that starts vertical then turns stays a scroll: the axis locks once.
      const base = { pointerType: "touch", pointerId: 9, button: 0 }
      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerMove(surface, { ...base, clientX: 205, clientY: 130 })
      fireEvent.pointerMove(surface, { ...base, clientX: 280, clientY: 140 })
      fireEvent.pointerUp(surface, { ...base, clientX: 280, clientY: 140 })
      expect(archive.handler).not.toHaveBeenCalled()
      expect(cardOf().style.transform).toBe("")
    })

    it("hands the gesture back on pointercancel, and springs home", () => {
      const { container } = render(
        <SwipeActions right={archive}>
          <Card />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement
      const base = { pointerType: "touch", pointerId: 7, button: 0 }

      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerMove(surface, { ...base, clientX: 240, clientY: 100 })
      expect(cardOf().style.transform).toBe("translateX(40px)")
      fireEvent.pointerCancel(surface, { ...base, clientX: 240, clientY: 100 })

      expect(cardOf().style.transform).toBe("")
      expect(archive.handler).not.toHaveBeenCalled()
    })
  })

  describe("a short swipe springs back, a full swipe runs the action once", () => {
    it("runs nothing below the activation distance and springs home", () => {
      const { container } = render(
        <SwipeActions right={archive}>
          <Card />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement

      swipe(surface, 40) // past the slop, short of the 56px activation
      expect(archive.handler).not.toHaveBeenCalled()
      expect(cardOf().style.transform).toBe("")
    })

    it("runs the swiped direction's action once, then springs home", () => {
      const { container } = render(
        <SwipeActions left={remove} right={archive}>
          <Card />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement

      swipe(surface, 96)
      expect(archive.handler).toHaveBeenCalledTimes(1)
      expect(remove.handler).not.toHaveBeenCalled()
      expect(cardOf().style.transform).toBe("")

      swipe(surface, -96)
      expect(remove.handler).toHaveBeenCalledTimes(1)
      expect(cardOf().style.transform).toBe("")
    })

    it("runs the action again on a second swipe: once per gesture, not once per card", () => {
      const { container } = render(
        <SwipeActions right={archive}>
          <Card />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement

      swipe(surface, 96)
      swipe(surface, 96)
      expect(archive.handler).toHaveBeenCalledTimes(2)
    })

    it("clamps the drag to the panel width, and to the sides that have an action", () => {
      const { container } = render(
        <SwipeActions right={archive}>
          <Card />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement
      const base = { pointerType: "touch", pointerId: 7, button: 0 }

      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerMove(surface, { ...base, clientX: 400, clientY: 100 })
      expect(cardOf().style.transform).toBe("translateX(80px)")
      // No action on the left: that side gives the drag nothing, so it holds at home.
      fireEvent.pointerMove(surface, { ...base, clientX: -400, clientY: 100 })
      expect(cardOf().style.transform).toBe("")
      fireEvent.pointerUp(surface, { ...base, clientX: -400, clientY: 100 })
      expect(archive.handler).not.toHaveBeenCalled()
    })

    it("does not turn a tap on the card into a swipe, and keeps the card's own click", () => {
      const cardClick = vi.fn()
      const { container } = render(
        <SwipeActions right={archive}>
          <Card onClick={cardClick} />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement
      const base = { pointerType: "touch", pointerId: 7, button: 0 }

      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerUp(surface, { ...base, clientX: 200, clientY: 100 })
      expect(archive.handler).not.toHaveBeenCalled()
      fireEvent.click(container.querySelector("[data-slot=own-card]")!)
      expect(cardClick).toHaveBeenCalledTimes(1)
    })

    it("swallows the card's click after a swipe, so a dragged link does not also navigate", () => {
      const cardClick = vi.fn()
      const { container } = render(
        <SwipeActions right={archive}>
          <Card onClick={cardClick} />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement
      const base = { pointerType: "touch", pointerId: 7, button: 0 }

      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerMove(surface, { ...base, clientX: 240, clientY: 100 })
      fireEvent.pointerUp(surface, { ...base, clientX: 240, clientY: 100 })
      fireEvent.click(container.querySelector("[data-slot=own-card]")!)

      expect(cardClick).not.toHaveBeenCalled()
    })

    it("does not swallow the next real tap when a swipe left no click behind", () => {
      const cardClick = vi.fn()
      const { container } = render(
        <SwipeActions right={archive}>
          <Card onClick={cardClick} />
        </SwipeActions>,
      )
      const surface = container.querySelector("[data-slot=swipe-actions]") as HTMLElement
      const base = { pointerType: "touch", pointerId: 7, button: 0 }

      // A touch drag that produces no click.
      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerMove(surface, { ...base, clientX: 240, clientY: 100 })
      fireEvent.pointerUp(surface, { ...base, clientX: 240, clientY: 100 })

      // The next tap on the same card.
      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerUp(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.click(container.querySelector("[data-slot=own-card]")!)

      expect(cardClick).toHaveBeenCalledTimes(1)
    })
  })

  describe("keyboard and screen reader (frontend#316: every action without a swipe)", () => {
    it("keeps each action a real focusable button, after the card in tab order", () => {
      const { container } = render(
        <SwipeActions left={remove} right={archive}>
          <Card />
        </SwipeActions>,
      )

      const card = container.querySelector("[data-slot=own-card]")!
      const buttons = screen.getAllByRole("button")
      const archiveIndex = buttons.indexOf(screen.getByRole("button", { name: "Archive" }) as HTMLElement)
      const cardIndex = buttons.indexOf(card as HTMLElement)
      expect(archiveIndex).toBeGreaterThan(cardIndex)
      expect(screen.getByRole("button", { name: "Archive" }).getAttribute("tabindex")).toBeNull()
    })

    it("reveals the panel when its button is focused, and springs home on blur", () => {
      render(
        <SwipeActions right={archive}>
          <Card />
        </SwipeActions>,
      )
      const button = screen.getByRole("button", { name: "Archive" })

      fireEvent.focus(button)
      expect(cardOf().style.transform).toBe("translateX(80px)")
      fireEvent.blur(button)
      expect(cardOf().style.transform).toBe("")
    })

    it("runs the action once on the button's own click, without a swipe", () => {
      render(
        <SwipeActions right={archive}>
          <Card />
        </SwipeActions>,
      )

      fireEvent.click(screen.getByRole("button", { name: "Archive" }))
      expect(archive.handler).toHaveBeenCalledTimes(1)
      expect(cardOf().style.transform).toBe("")
    })
  })

  it("keeps the card's own classes and props, working through useRender elements", () => {
    const { container } = render(
      <SwipeActions right={archive}>
        <a data-slot="own-card" href="/keys/1" className="min-h-11 w-full rounded-xl bg-card px-3 py-2 text-sm">
          Rotate the deploy key
        </a>
      </SwipeActions>,
    )

    const link = container.querySelector("a[data-slot=own-card]")!
    expect(link.getAttribute("href")).toBe("/keys/1")
    expect(screen.getByRole("link", { name: /Rotate the deploy key/ })).toBeTruthy()
  })
})