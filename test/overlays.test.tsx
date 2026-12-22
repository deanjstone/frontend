import { cleanup, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from "../registry/base-nova/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../registry/base-nova/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "../registry/base-nova/ui/drawer"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "../registry/base-nova/ui/sheet"
import { installUiSdkStubs } from "./setup/ui-sdk"

installUiSdkStubs()

// Curve-safe overlays (design-system#140). jsdom resolves no CSS, so these tests read
// the utility classes each overlay edge carries. The pixel check on a real device is
// design-system#141.

const sonnerProps = vi.hoisted(() => ({ current: undefined as Record<string, unknown> | undefined }))

vi.mock("sonner", () => ({
  Toaster: (props: Record<string, unknown>) => {
    sonnerProps.current = props
    return null
  },
}))

vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "light" }) }))

afterEach(() => {
  cleanup()
  sonnerProps.current = undefined
})

const classesOf = (element: Element | null) => (element?.getAttribute("class") ?? "").split(/\s+/)

function renderSheet(side: "top" | "right" | "bottom" | "left", children?: ReactNode) {
  render(
    <Sheet open>
      <SheetContent side={side}>
        <SheetHeader>
          <SheetTitle>Title</SheetTitle>
          <SheetDescription>Description</SheetDescription>
        </SheetHeader>
        {children}
      </SheetContent>
    </Sheet>,
  )
  return document.querySelector('[data-slot="dialog-content"]')
}

describe("SheetContent insets", () => {
  // A sheet is a floating card: 0.5rem past the safe area on each edge it touches.
  it("clears the status bar and both curves on a top sheet", () => {
    const classes = classesOf(renderSheet("top"))
    expect(classes).toContain("data-[side=top]:top-[calc(var(--safe-t)+0.5rem)]")
    expect(classes).toContain("data-[side=top]:left-[calc(var(--safe-l)+0.5rem)]")
    expect(classes).toContain("data-[side=top]:right-[calc(var(--safe-r)+0.5rem)]")
  })

  it("clears the home indicator and both curves on a bottom sheet", () => {
    const classes = classesOf(renderSheet("bottom"))
    expect(classes).toContain("data-[side=bottom]:bottom-[calc(var(--safe-b)+0.5rem)]")
    expect(classes).toContain("data-[side=bottom]:left-[calc(var(--safe-l)+0.5rem)]")
    expect(classes).toContain("data-[side=bottom]:right-[calc(var(--safe-r)+0.5rem)]")
  })

  it("clears the top, bottom and outer curve of a left sheet", () => {
    const classes = classesOf(renderSheet("left"))
    expect(classes).toContain("data-[side=left]:top-[calc(var(--safe-t)+0.5rem)]")
    expect(classes).toContain("data-[side=left]:bottom-[calc(var(--safe-b)+0.5rem)]")
    expect(classes).toContain("data-[side=left]:left-[calc(var(--safe-l)+0.5rem)]")
  })

  it("clears the top, bottom and outer curve of a right sheet", () => {
    const classes = classesOf(renderSheet("right"))
    expect(classes).toContain("data-[side=right]:top-[calc(var(--safe-t)+0.5rem)]")
    expect(classes).toContain("data-[side=right]:bottom-[calc(var(--safe-b)+0.5rem)]")
    expect(classes).toContain("data-[side=right]:right-[calc(var(--safe-r)+0.5rem)]")
  })
})

describe("SheetContent close button", () => {
  // The SDK shows a dialog one microtask after it renders, so wait for it before looking for a button.
  const closeOf = async (side: "top" | "right" | "bottom" | "left") => {
    renderSheet(side)
    return classesOf(await screen.findByRole("button", { name: "Close" }))
  }

  // The card's own inset already clears the safe area on every side, so the button is a plain
  // 0.75rem off the card's corner on each of them.
  it.each(["top", "right", "bottom", "left"] as const)(
    "sits in the card's top-right corner on a %s sheet",
    async (side) => {
      const classes = await closeOf(side)
      expect(classes).toContain("top-3")
      expect(classes).toContain("right-3")
    },
  )
})

function renderDialog(showCloseButton?: boolean) {
  render(
    <Dialog open>
      <DialogContent showCloseButton={showCloseButton}>
        <DialogHeader>
          <DialogTitle>A long dialog title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>,
  )
  return document.querySelector('[data-slot="dialog-content"]')
}

describe("DialogContent insets", () => {
  it("caps its height to the viewport minus twice the larger vertical inset, and scrolls", () => {
    const classes = classesOf(renderDialog())
    expect(classes).toContain("max-h-[calc(100dvh-2*max(0.5rem,var(--safe-t),var(--safe-b)))]")
    expect(classes).toContain("overflow-y-auto")
  })

  it("keeps a side margin of at least 0.5rem, and the larger side inset when there is one", () => {
    const classes = classesOf(renderDialog())
    expect(classes).toContain("max-w-[calc(100%-2*max(0.5rem,var(--safe-l),var(--safe-r)))]")
    expect(classes).not.toContain("max-w-[calc(100%-2rem)]")
  })
})

describe("AlertDialogContent insets", () => {
  it("caps its height to the viewport minus twice the larger vertical inset, and scrolls", () => {
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle>Delete?</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
        </AlertDialogContent>
      </AlertDialog>,
    )
    const classes = classesOf(document.querySelector('[data-slot="alert-dialog-content"]'))
    expect(classes).toContain("max-h-[calc(100dvh-2*max(0.5rem,var(--safe-t),var(--safe-b)))]")
    expect(classes).toContain("overflow-y-auto")
  })
})

describe("DialogHeader close button clearance", () => {
  it("reserves room for the close button when the dialog shows one", () => {
    renderDialog()
    expect(classesOf(document.querySelector('[data-slot="dialog-header"]'))).toContain(
      "group-data-[close-button]/dialog-content:pr-10",
    )
    expect(document.querySelector('[data-slot="dialog-content"]')?.hasAttribute("data-close-button")).toBe(true)
  })

  it("leaves no close-button marker when the dialog hides it", () => {
    renderDialog(false)
    expect(document.querySelector('[data-slot="dialog-content"]')?.hasAttribute("data-close-button")).toBe(false)
  })
})

function renderDrawer(props: { showCloseButton?: boolean; snapPoints?: number[] } = {}) {
  const { showCloseButton, snapPoints } = props
  render(
    <Drawer open snapPoints={snapPoints}>
      <DrawerContent showCloseButton={showCloseButton}>
        <DrawerHeader>
          <DrawerTitle>Title</DrawerTitle>
          <DrawerDescription>Description</DrawerDescription>
        </DrawerHeader>
      </DrawerContent>
    </Drawer>,
  )
  return document.querySelector('[data-slot="drawer-content"]')
}

describe("DrawerContent insets", () => {
  // The SDK pins the sheet it drives to the visual viewport's edge on both drivers, so the card is
  // an inner element and the sheet's own padding floats it: the same 0.5rem past the safe area as
  // a sheet's card, on the edge it sits against and on the others.
  it("clears the status bar when a snap point takes it to the full screen height", () => {
    const classes = classesOf(renderDrawer({ snapPoints: [0.5, 1] }))
    expect(classes).toContain("data-[swipe-axis=y]:data-snap-points:pt-[calc(var(--safe-t)+0.5rem)]")
  })

  it("clears the home indicator and both curves on a bottom drawer", () => {
    const classes = classesOf(renderDrawer())
    expect(classes).toContain("data-[swipe-direction=down]:pb-[calc(var(--safe-b)+0.5rem)]")
    expect(classes).toContain("data-[swipe-axis=y]:pl-[calc(var(--safe-l)+0.5rem)]")
    expect(classes).toContain("data-[swipe-axis=y]:pr-[calc(var(--safe-r)+0.5rem)]")
  })

  it("clears the top and bottom of a side drawer", () => {
    const classes = classesOf(renderDrawer())
    expect(classes).toContain("data-[swipe-axis=x]:pt-[calc(var(--safe-t)+0.5rem)]")
    expect(classes).toContain("data-[swipe-axis=x]:pb-[calc(var(--safe-b)+0.5rem)]")
  })

  it("paints the floating card inside the sheet, not on the sheet the SDK drives", () => {
    renderDrawer()
    const card = classesOf(document.querySelector('[data-slot="drawer-card"]'))
    expect(card).toContain("rounded-xl")
    expect(card).toContain("bg-popover")
    expect(card).toContain("shadow-lg")
    expect(card).toContain("contrast-more:ring-2")
    expect(card).toContain("group-data-[swipe-axis=x]/drawer-content:flex-row")
  })
})

describe("DrawerContent close button", () => {
  it("has no close button by default, so existing drawers render as before", () => {
    renderDrawer()
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull()
  })

  it("renders a labelled close button when asked, for VoiceOver and keyboard users", () => {
    renderDrawer({ showCloseButton: true })
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy()
  })
})

describe("Toaster offsets", () => {
  it("defaults the top and bottom offsets below the status bar and above the home indicator", async () => {
    const { Toaster } = await import("../registry/base-nova/ui/sonner")
    render(<Toaster />)
    expect(sonnerProps.current?.offset).toEqual({
      top: "calc(var(--safe-t) + 8px)",
      bottom: "calc(var(--safe-b) + 8px)",
    })
  })

  it("defaults the mobile offsets the same way", async () => {
    const { Toaster } = await import("../registry/base-nova/ui/sonner")
    render(<Toaster />)
    expect(sonnerProps.current?.mobileOffset).toEqual({
      top: "calc(var(--safe-t) + 8px)",
      bottom: "calc(var(--safe-b) + 8px)",
    })
  })

  it("lets a consumer's own offset replace the default", async () => {
    const { Toaster } = await import("../registry/base-nova/ui/sonner")
    render(<Toaster offset={24} />)
    expect(sonnerProps.current?.offset).toBe(24)
  })
})
