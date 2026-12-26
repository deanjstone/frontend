import * as React from "react"
import { cn } from "cn"

/** The width of a revealed panel, and of the drag it takes to reveal one. */
const PANEL_WIDTH = 80
/** A drag this far (70% of the panel) is a full swipe and runs the action. */
const ACTIVATION = 56
/** This many pixels of movement before the gesture picks an axis: a deliberate drag, not a tap. */
const SLOP = 8

/** The panel's colour, from the theme's status and primary tokens. */
const PANEL_COLOURS = {
  primary: "bg-primary text-primary-foreground",
  critical: "bg-critical text-critical-foreground",
  success: "bg-success text-success-foreground",
  warning: "bg-warning text-warning-foreground",
} as const

type SwipeActionColour = keyof typeof PANEL_COLOURS

type SwipeAction = {
  /** Shown in the revealed panel. */
  icon?: React.ReactNode
  /** The action's name: the revealed button's label, and what a screen reader announces. */
  label: string
  /** Runs once per full swipe, and once per click, tap or Enter on the revealed button. */
  handler: () => void
  /** The panel's colour. Default `primary`. */
  colour?: SwipeActionColour
}

type SwipeActionsProps = React.ComponentProps<"div"> & {
  /** The card. Its whole surface is the swipe layer's handle. */
  children: React.ReactNode
  /** The action a swipe towards the left runs. Its panel sits behind the card's right edge. */
  left?: SwipeAction
  /** The action a swipe towards the right runs. Its panel sits behind the card's left edge. */
  right?: SwipeAction
}

type Gesture = {
  pointerId: number
  x: number
  y: number
  /** Locked on the first movement past the slop: a horizontal drag, or the page's scroll. */
  axis: "x" | "y" | null
}

// A full swipe's revealed panel, the same panel a keyboard user gets by focusing its button.
// The wrapper never calls preventDefault on a touch and leaves `touch-action` on `pan-y`, so a
// vertical pan stays the page's own scroll and the browser's edge-swipe back gesture keeps working.
function SwipeActionPanel({
  action,
  swipe,
  onReveal,
  onSpring,
}: {
  action: SwipeAction
  swipe: "left" | "right"
  onReveal: (side: "left" | "right") => void
  onSpring: () => void
}) {
  return (
    <div
      data-slot="swipe-actions-panel"
      data-swipe={swipe}
      data-colour={action.colour ?? "primary"}
      className={cn(
        "absolute inset-y-0 z-0 flex w-20 items-center justify-center",
        swipe === "left" ? "right-0" : "left-0",
      )}
    >
      <button
        type="button"
        data-slot="swipe-actions-button"
        className={cn(
          "flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 px-1 text-xs font-medium outline-none",
          "focus-visible:z-20 focus-visible:ring-3 focus-visible:ring-ring/50",
          PANEL_COLOURS[action.colour ?? "primary"],
        )}
        onClick={(event) => {
          event.stopPropagation()
          action.handler()
        }}
        onFocus={() => onReveal(swipe)}
        onBlur={onSpring}
      >
        {action.icon ? <span aria-hidden className="flex items-center justify-center">{action.icon}</span> : null}
        <span className="w-full text-center wrap-anywhere">{action.label}</span>
      </button>
    </div>
  )
}

// One action per swipe direction, behind a card (frontend#316): the card-list item takes a
// `swipe` prop and wraps itself in this, and a consumer with their own card wraps it directly.
//   <SwipeActions left={remove} right={archive}><MyCard /></SwipeActions>
// A short swipe springs back; a full swipe runs the action once. Each panel's button is a real
// button: Tab reaches it after the card, focusing it reveals the panel, and Enter or a tap runs
// the action, so nothing needs a swipe.
function SwipeActions({ children, left, right, className, ...props }: SwipeActionsProps) {
  const [offset, setOffset] = React.useState(0)
  const [dragging, setDragging] = React.useState(false)
  const gesture = React.useRef<Gesture | null>(null)
  // A swipe ended in a drag: the click it leaves behind must not also navigate the card.
  const swallowedClick = React.useRef(false)

  const spring = React.useCallback(() => {
    setOffset(0)
    setDragging(false)
  }, [])

  const reveal = React.useCallback((side: "left" | "right") => {
    setDragging(true)
    setOffset(side === "left" ? -PANEL_WIDTH : PANEL_WIDTH)
  }, [])

  const onPointerDown = React.useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return
    // A drag's click, if the browser sends one, comes before the next press: a press starts clean.
    swallowedClick.current = false
    gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, axis: null }
    setDragging(true)
    // Keep the gesture when a fast finger outruns the card. The browser's scroll still wins:
    // it cancels the pointer (below) and the card springs home.
    const surface = event.currentTarget
    if (typeof surface.setPointerCapture === "function") {
      try {
        surface.setPointerCapture(event.pointerId)
      } catch {
        // A captured or gone pointer: the gesture ends on the next up or cancel either way.
      }
    }
  }, [])

  const onPointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const current = gesture.current
      if (!current || event.pointerId !== current.pointerId) return
      const dx = event.clientX - current.x
      const dy = event.clientY - current.y
      if (current.axis === null) {
        if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return
        // The first deliberate move locks the axis: mostly vertical is the page's scroll, never a swipe.
        current.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
      }
      if (current.axis !== "x") return
      setOffset(Math.min(Math.max(dx, left ? -PANEL_WIDTH : 0), right ? PANEL_WIDTH : 0))
    },
    [left, right],
  )

  const onPointerUp = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const current = gesture.current
      gesture.current = null
      if (!current || event.pointerId !== current.pointerId) return
      const dx = event.clientX - current.x
      const wasDrag = current.axis === "x" && Math.abs(dx) >= SLOP
      if (wasDrag) {
        swallowedClick.current = true
        if (Math.abs(dx) >= ACTIVATION) {
          if (dx < 0) left?.handler()
          else right?.handler()
        }
      }
      spring()
    },
    [left, right, spring],
  )

  const onPointerCancel = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (gesture.current?.pointerId !== event.pointerId) return
      gesture.current = null
      spring()
    },
    [spring],
  )

  const onClickCapture = React.useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (!swallowedClick.current) return
    swallowedClick.current = false
    event.preventDefault()
    event.stopPropagation()
  }, [])

  return (
    <div
      data-slot="swipe-actions"
      data-swiping={dragging ? "true" : undefined}
      className={cn(
        "relative w-full touch-pan-y overflow-hidden rounded-xl",
        dragging ? "select-none" : "",
        className,
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClickCapture={onClickCapture}
      {...props}
    >
      <div
        data-slot="swipe-actions-card"
        style={{ transform: offset === 0 ? undefined : `translateX(${offset}px)` }}
        className={cn(
          "relative z-10 w-full touch-pan-y bg-card",
          dragging ? "transition-none" : "transition-transform duration-200 ease-out motion-reduce:transition-none",
        )}
      >
        {children}
      </div>
      {right ? <SwipeActionPanel action={right} swipe="right" onReveal={reveal} onSpring={spring} /> : null}
      {left ? <SwipeActionPanel action={left} swipe="left" onReveal={reveal} onSpring={spring} /> : null}
    </div>
  )
}

export { SwipeActions }
export type { SwipeAction, SwipeActionColour, SwipeActionsProps }