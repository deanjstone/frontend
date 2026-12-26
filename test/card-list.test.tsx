import { cleanup, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CardList, CardListGroup, CardListItem } from "../registry/base-nova/blocks/card-list"

afterEach(cleanup)

const LONG_TITLE =
  "A very long card title that keeps going well past the width of a 320 pixel phone screen and must wrap, never be cut, never widening the page"
const LONG_BRANCH = "feat/316-a-branch-name-with-no-spaces-that-keeps-going-past-the-width-of-the-phone-screen"

describe("CardList", () => {
  it("is a plain container that keeps its children inside the page width", () => {
    const { container } = render(
      <CardList className="extra">
        <CardListGroup heading="argus" />
      </CardList>,
    )

    const root = container.querySelector("[data-slot=card-list]")!
    expect(root.className).toContain("min-w-0")
    expect(root.className).toContain("extra")
  })
})

describe("CardListGroup", () => {
  it("labels its region with the group heading", () => {
    render(<CardListGroup heading="argus" />)

    const region = screen.getByRole("region", { name: "argus" })
    expect(region.getAttribute("data-slot")).toBe("card-list-group")
    expect(screen.getByRole("heading", { level: 2, name: "argus" })).toBeTruthy()
  })

  it("uses the heading level it is given", () => {
    render(<CardListGroup heading="argus" headingLevel={3} />)

    expect(screen.getByRole("heading", { level: 3, name: "argus" })).toBeTruthy()
  })

  it("shows the item count beside the heading when given", () => {
    render(<CardListGroup heading="argus" count={12} />)

    const count = screen.getByText("12")
    expect(count.getAttribute("data-slot")).toBe("card-list-group-count")
  })

  it("lists its cards, one list item each", () => {
    render(
      <CardListGroup heading="argus">
        <CardListItem title="First" />
        <CardListItem title="Second" />
      </CardListGroup>,
    )

    const list = screen.getByRole("list")
    expect(within(list).getAllByRole("listitem")).toHaveLength(2)
  })

  describe("empty group", () => {
    it("keeps the heading and says the group is empty, with no list", () => {
      render(<CardListGroup heading="homelab" />)

      expect(screen.getByRole("heading", { name: "homelab" })).toBeTruthy()
      expect(screen.getByText("Nothing here")).toBeTruthy()
      expect(screen.queryByRole("list")).toBeNull()
    })

    it("takes its own empty message", () => {
      render(<CardListGroup heading="homelab" empty="No open items" />)

      expect(screen.getByText("No open items")).toBeTruthy()
    })

    it("counts null and false children as empty", () => {
      render(
        <CardListGroup heading="homelab">
          {null}
          {false}
        </CardListGroup>,
      )

      expect(screen.queryByRole("list")).toBeNull()
      expect(screen.getByText("Nothing here")).toBeTruthy()
    })
  })
})

describe("CardListItem", () => {
  it("puts the title on the first row and the details on the second", () => {
    const { container } = render(
      <CardListItem
        title="Fix the promotion card"
        status="Active"
        branch="fix/promotion-card"
        check="Passing"
        time="2m ago"
      />,
    )

    const rows = container.querySelectorAll("[data-slot=card-list-item-row]")
    expect(rows).toHaveLength(2)
    expect(within(rows[0] as HTMLElement).getByText("Fix the promotion card")).toBeTruthy()

    const second = rows[1] as HTMLElement
    const order = ["Active", "fix/promotion-card", "Passing", "2m ago"].map((text) =>
      within(second).getByText(text),
    )
    order.forEach((node, index) => {
      if (index === 0) return
      expect(order[index - 1].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
  })

  it("renders no second row, and no empty slots, when it has no details", () => {
    const { container } = render(<CardListItem title="Only a title" />)

    expect(container.querySelectorAll("[data-slot=card-list-item-row]")).toHaveLength(1)
    expect(container.querySelector("[data-slot=card-list-item-branch]")).toBeNull()
    expect(container.querySelector("[data-slot=card-list-item-time]")).toBeNull()
  })

  it("sets the branch in monospace and lets it shrink and wrap", () => {
    render(<CardListItem title="T" branch="feat/188-grouped-two-row-card" />)

    const branch = screen.getByText("feat/188-grouped-two-row-card")
    expect(branch.className).toContain("font-mono")
    expect(branch.className).toContain("wrap-anywhere")
    expect(branch.className).not.toMatch(/\btruncate\b/)
    expect(branch.className).toContain("min-w-0")
  })

  it("keeps the status, check and time at full width and pushes the time to the right edge", () => {
    render(<CardListItem title="T" status="Working" check="Running" time="now" />)

    expect(screen.getByText("Working").className).toContain("shrink-0")
    expect(screen.getByText("Running").className).toContain("shrink-0")
    const time = screen.getByText("now")
    expect(time.className).toContain("shrink-0")
    expect(time.className).toContain("ml-auto")
  })

  describe("wrapping (design-system#205)", () => {
    it("wraps a long title in full, and breaks a token with no spaces, without widening its card", () => {
      render(<CardListItem title={LONG_TITLE} />)

      const title = screen.getByText(LONG_TITLE)
      expect(title.className).toContain("wrap-anywhere")
      expect(title.className).toContain("min-w-0")
      expect(title.className).not.toMatch(/\btruncate\b|line-clamp/)
    })

    it("sets no tooltip on the title, because nothing is cut off", () => {
      render(<CardListItem title={LONG_TITLE} />)

      expect(screen.getByText(LONG_TITLE).getAttribute("title")).toBeNull()
    })

    it("wraps a long group heading", () => {
      render(<CardListGroup heading={LONG_TITLE} />)

      const heading = screen.getByText(LONG_TITLE)
      expect(heading.className).toContain("wrap-anywhere")
      expect(heading.className).not.toMatch(/\btruncate\b/)
    })

    it("clips the card itself, so nothing inside can push the page wider", () => {
      const { container } = render(<CardListItem title={LONG_TITLE} branch={LONG_TITLE} />)

      const card = container.querySelector("[data-slot=card-list-item]")!
      expect(card.className).toContain("min-w-0")
      expect(card.className).toContain("overflow-hidden")
      // A button sizes to its content, not to its container, so a long title would widen the page
      // unless the card is told to fill the list item (found in WebKit at 390 px, design-system#188).
      expect(card.className).toMatch(/(^|\s)w-full(\s|$)/)
      expect(container.querySelector("li")!.className).toContain("min-w-0")
    })
  })

  describe("touch size", () => {
    it("is at least 44px tall, whatever it holds", () => {
      const { container } = render(<CardListItem title="Short" />)

      expect(container.querySelector("[data-slot=card-list-item]")!.className).toContain("min-h-11")
    })
  })

  describe("active card", () => {
    it("marks the active card for assistive tech and styling, and raises it", () => {
      const { container } = render(<CardListItem title="Open one" active />)

      const card = container.querySelector("[data-slot=card-list-item]")!
      expect(card.getAttribute("aria-current")).toBe("true")
      expect(card.getAttribute("data-active")).toBe("true")
      expect(card.className).toContain("shadow-md")
    })

    it("leaves a card that is not active flat and unmarked", () => {
      const { container } = render(<CardListItem title="Other one" />)

      const card = container.querySelector("[data-slot=card-list-item]")!
      expect(card.getAttribute("aria-current")).toBeNull()
      expect(card.getAttribute("data-active")).toBeNull()
      expect(card.className).not.toContain("shadow-md")
    })
  })

  describe("render", () => {
    it("is a div until it is told what to be", () => {
      const { container } = render(<CardListItem title="Static" />)

      expect(container.querySelector("[data-slot=card-list-item]")!.tagName).toBe("DIV")
    })

    it("becomes the link or button it is given, keeping its layout and its label", () => {
      render(
        <CardList>
          <CardListGroup heading="argus">
            <CardListItem title="Go" render={<a href="/items/1" />} />
            <CardListItem title="Act" render={<button type="button" />} />
          </CardListGroup>
        </CardList>,
      )

      const link = screen.getByRole("link", { name: /Go/ })
      expect(link.getAttribute("href")).toBe("/items/1")
      expect(link.getAttribute("data-slot")).toBe("card-list-item")
      expect(screen.getByRole("button", { name: /Act/ })).toBeTruthy()
    })

    it("shows a focus ring on an interactive card", () => {
      render(<CardListItem title="Go" render={<a href="/x" />} />)

      expect(screen.getByRole("link").className).toContain("focus-visible:ring-")
    })
  })

  describe("compact form (frontend#316)", () => {
    it("puts the title and every detail on one row that cuts off with an ellipsis", () => {
      const { container } = render(
        <CardListItem
          compact
          title="Rotate the deploy key"
          status="Active"
          branch="chore/ts-key"
          check="CI green"
          time="1w"
        />,
      )

      const rows = container.querySelectorAll("[data-slot=card-list-item-row]")
      expect(rows).toHaveLength(1)
      const row = rows[0] as HTMLElement
      // In order on the single line: title, then status, branch, check, time.
      const order = ["Rotate the deploy key", "Active", "chore/ts-key", "CI green", "1w"].map((text) =>
        within(row).getByText(text),
      )
      order.forEach((node, index) => {
        if (index === 0) return
        expect(order[index - 1].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      })
    })

    it("wraps the title and never cuts it off, so the details are what truncate first", () => {
      render(
        <CardListItem compact title={LONG_TITLE} branch={LONG_BRANCH} status="Working" check="Running" time="now" />,
      )

      const title = document.querySelector("[data-slot=card-list-item-title]")!
      expect(title.className).toContain("wrap-anywhere")
      expect(title.className).toContain("min-w-0")
      expect(title.className).not.toMatch(/\btruncate\b/)
      expect(title.textContent).toBe(LONG_TITLE)
      const branch = document.querySelector("[data-slot=card-list-item-branch]")!
      expect(branch.className).toContain("truncate")
      expect(branch.className).toContain("min-w-0")
      expect(branch.className).not.toContain("font-mono")
      expect(branch.textContent).toBe(LONG_BRANCH)
      for (const text of ["Working", "Running", "now"]) {
        expect(screen.getByText(text).className).toContain("shrink-0")
      }
    })

    it("stacks the title above the details below sm, and sets them side by side from sm up", () => {
      const { container } = render(<CardListItem compact title="T" status="Active" branch="chore/x" time="1w" />)

      const row = container.querySelector("[data-slot=card-list-item-row]")!
      expect(row.className).toContain("flex-col")
      expect(row.className).toContain("sm:flex-row")
      const title = container.querySelector("[data-slot=card-list-item-title]")!
      expect(title.className).toContain("w-full")
      expect(title.className).toContain("sm:flex-1")
      const details = container.querySelector("[data-slot=card-list-item-details]")!
      expect(details.className).toContain("min-w-0")
      expect(details.className).toContain("w-full")
      expect(details.className).toContain("sm:max-w-[50%]")
      expect(details.contains(screen.getByText("chore/x"))).toBe(true)
      expect(details.contains(title)).toBe(false)
    })

    it("keeps the title wrapping at a 390 px phone, with the details in their own box beside or below it", () => {
      render(<CardListItem compact title={LONG_TITLE} branch={LONG_BRANCH} status="Working" time="now" />)

      const title = document.querySelector("[data-slot=card-list-item-title]")!
      expect(title.className).not.toMatch(/\btruncate\b|text-ellipsis/)
      expect(title.className).toContain("wrap-anywhere")
    })

    it("is off by default: the two-row card wraps and never cuts off", () => {
      const { container } = render(<CardListItem title={LONG_TITLE} branch={LONG_BRANCH} status="Active" time="1w" />)

      expect(container.querySelectorAll("[data-slot=card-list-item-row]")).toHaveLength(2)
      expect(screen.getByText(LONG_TITLE).className).not.toMatch(/\btruncate\b/)
      expect(screen.getByText(LONG_TITLE).className).toContain("wrap-anywhere")
      expect(container.querySelector("[data-slot=card-list-item]")!.className).toContain("min-h-11")
    })
  })

  describe("swipe actions (frontend#316)", () => {
    const archive = { icon: null, label: "Archive", handler: vi.fn() }

    const fullSwipe = (surface: HTMLElement) => {
      const base = { pointerType: "touch", pointerId: 7, button: 0 }
      fireEvent.pointerDown(surface, { ...base, clientX: 200, clientY: 100 })
      fireEvent.pointerMove(surface, { ...base, clientX: 296, clientY: 100 })
      fireEvent.pointerUp(surface, { ...base, clientX: 296, clientY: 100 })
    }

    it("wraps the card in the swipe layer when given actions, and runs a full swipe once", () => {
      const { container } = render(
        <CardList>
          <CardListGroup heading="argus">
            <CardListItem title="Rotate the key" time="1w" swipe={{ right: archive }} render={<button type="button" />} />
          </CardListGroup>
        </CardList>,
      )

      const li = container.querySelector("li")!
      expect(li.querySelector("[data-slot=swipe-actions]")).toBeTruthy()
      const card = li.querySelector("[data-slot=swipe-actions-card]")!
      expect(card.querySelector("[data-slot=card-list-item]")!.className).toContain("min-h-11")
      expect(screen.getByRole("button", { name: "Archive" })).toBeTruthy()

      fullSwipe(container.querySelector("[data-slot=swipe-actions]") as HTMLElement)
      expect(archive.handler).toHaveBeenCalledTimes(1)
      // After the action the card springs home inside the swipe layer.
      expect(card.style.transform).toBe("")
    })

    it("adds no swipe layer without the prop: the card is exactly as before", () => {
      const { container } = render(<CardListItem title="Static card" />)

      expect(container.querySelector("[data-slot=swipe-actions]")).toBeNull()
      expect(container.querySelector("li")!.firstElementChild!.getAttribute("data-slot")).toBe("card-list-item")
    })
  })
})
