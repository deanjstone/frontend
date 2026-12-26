import * as React from "react"
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cn } from "cn"

import type { SwipeAction } from "@/components/swipe-actions"
import { SwipeActions } from "@/components/swipe-actions"

type CardListProps = React.ComponentProps<"div">

// The page-width container for one or more groups. `min-w-0` lets it shrink inside a flex or grid
// parent, so a long title further down can never make the page scroll sideways.
function CardList({ className, ...props }: CardListProps) {
  return <div data-slot="card-list" className={cn("flex min-w-0 flex-col gap-5", className)} {...props} />
}

type CardListGroupProps = Omit<React.ComponentProps<"section">, "title"> & {
  /** The group's name, for example a repo. Labels the region and is its heading. */
  heading: React.ReactNode
  /** The heading element's level. Default 2; use 3 when the page already has an h2 above the list. */
  headingLevel?: 2 | 3 | 4
  /** A number shown beside the heading, for example how many cards the group holds. */
  count?: React.ReactNode
  /** Shown in place of the list when the group has no cards. */
  empty?: React.ReactNode
}

// A heading and its cards. A group with no cards keeps its heading and says so, rather than vanishing.
function CardListGroup({
  heading,
  headingLevel = 2,
  count,
  empty = "Nothing here",
  className,
  children,
  ...props
}: CardListGroupProps) {
  const headingId = React.useId()
  const Heading = `h${headingLevel}` as const
  const hasCards = React.Children.toArray(children).length > 0

  return (
    <section
      data-slot="card-list-group"
      aria-labelledby={headingId}
      className={cn("flex min-w-0 flex-col gap-2", className)}
      {...props}
    >
      <Heading
        id={headingId}
        data-slot="card-list-group-heading"
        className="flex min-w-0 items-baseline gap-2 px-1 text-sm font-medium"
      >
        <span className="min-w-0 wrap-anywhere">{heading}</span>
        {count !== undefined ? (
          <span data-slot="card-list-group-count" className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
            {count}
          </span>
        ) : null}
      </Heading>
      {hasCards ? (
        <ul data-slot="card-list-group-items" role="list" className="m-0 flex min-w-0 list-none flex-col gap-2 p-0">
          {children}
        </ul>
      ) : (
        <p data-slot="card-list-group-empty" className="px-1 text-sm text-muted-foreground">
          {empty}
        </p>
      )}
    </section>
  )
}

type CardListItemProps = Omit<useRender.ComponentProps<"div">, "title"> & {
  /** First row. Wraps onto more lines when it does not fit, and breaks a token with no spaces, so nothing is cut off. */
  title: React.ReactNode
  /** Second row, in this order: status, branch, check, time. Leave out what a card does not have. */
  status?: React.ReactNode
  branch?: React.ReactNode
  check?: React.ReactNode
  time?: React.ReactNode
  /** The selected card: raised off the list and marked `aria-current`. */
  active?: boolean
  /** The compact single-line form: the title, then every detail on one line that cuts off with an
   * ellipsis (frontend#316). Default `false`: the two-row card, where everything wraps in full. */
  compact?: boolean
  /** One action per swipe direction, behind the card (frontend#316): a full swipe runs it once,
   * and each action is also a button, reachable by keyboard and screen reader without a swipe.
   * Default: no swipe layer, the card exactly as before. */
  swipe?: { left?: SwipeAction; right?: SwipeAction }
}

// A two-row card: the title, then status, branch, check and time. Text wraps (design-system#205): the
// title and the branch wrap onto more lines, and only the branch gives way when the row is tight (320 px),
// so the other three stay readable. A div by default; pass `render={<a href />}`
// or `render={<button />}` to make the whole card the tap target. `compact` (frontend#316) collapses
// the card to one line that cuts off with an ellipsis; `swipe` (frontend#316) puts an action per swipe
// direction behind it, and every action is also a button, so it never needs a swipe.
function CardListItem({ title, status, branch, check, time, active = false, compact = false, swipe, className, render, ...props }: CardListItemProps) {
  const hasDetails = status != null || branch != null || check != null || time != null

  // Below `sm` the title stacks above the details; from `sm` they sit side by side. The title wraps and is
  // never cut off; the details line is the part that truncates.
  const content = compact ? (
    <span
      data-slot="card-list-item-row"
      className="flex w-full min-w-0 flex-col items-start gap-y-0.5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-x-2 sm:gap-y-0"
    >
      <span
        data-slot="card-list-item-title"
        className="w-full min-w-0 wrap-anywhere text-sm font-medium text-card-foreground sm:w-auto sm:flex-1"
      >
        {title}
      </span>
      {hasDetails ? (
        <span data-slot="card-list-item-details" className="flex w-full min-w-0 items-center gap-x-2 sm:w-auto sm:max-w-[50%] sm:shrink">
          {status != null ? (
            <span data-slot="card-list-item-status" className="shrink-0">
              {status}
            </span>
          ) : null}
          {branch != null ? (
            <span data-slot="card-list-item-branch" className="min-w-0 truncate">
              {branch}
            </span>
          ) : null}
          {check != null ? (
            <span data-slot="card-list-item-check" className="shrink-0">
              {check}
            </span>
          ) : null}
          {time != null ? (
            <span data-slot="card-list-item-time" className="ml-auto shrink-0 tabular-nums">
              {time}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  ) : (
    <>
      <span data-slot="card-list-item-row" className="flex min-w-0 items-center">
        <span
          data-slot="card-list-item-title"
          className="min-w-0 flex-1 font-medium wrap-anywhere"
        >
          {title}
        </span>
      </span>
      {hasDetails ? (
        <span
          data-slot="card-list-item-row"
          className="flex min-w-0 items-start gap-x-2 text-xs text-muted-foreground"
        >
          {status != null ? (
            <span data-slot="card-list-item-status" className="shrink-0">
              {status}
            </span>
          ) : null}
          {branch != null ? (
            <span data-slot="card-list-item-branch" className="min-w-0 font-mono wrap-anywhere">
              {branch}
            </span>
          ) : null}
          {check != null ? (
            <span data-slot="card-list-item-check" className="shrink-0">
              {check}
            </span>
          ) : null}
          {time != null ? (
            <span data-slot="card-list-item-time" className="ml-auto shrink-0 tabular-nums">
              {time}
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  )

  const card = useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "flex min-h-11 w-full min-w-0 overflow-hidden rounded-xl border px-3 py-2 text-left text-sm outline-none",
          compact ? "flex-row items-center gap-x-2" : "flex-col justify-center gap-1",
          "[a]:cursor-pointer [a]:transition-colors [a]:hover:bg-muted [a]:active:bg-accent",
          "[button]:cursor-pointer [button]:transition-colors [button]:hover:bg-muted [button]:active:bg-accent",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          active
            ? "relative z-10 border-border bg-card text-card-foreground shadow-md ring-1 ring-foreground/10"
            : "border-transparent bg-muted/50",
          className,
        ),
        "aria-current": active ? "true" : undefined,
        "data-active": active ? "true" : undefined,
        "data-compact": compact ? "true" : undefined,
        children: content,
      },
      props,
    ),
    render,
    state: { slot: "card-list-item", active },
  })

  return (
    <li data-slot="card-list-entry" className="m-0 min-w-0 list-none p-0">
      {swipe ? (
        <SwipeActions left={swipe.left} right={swipe.right}>
          {card}
        </SwipeActions>
      ) : (
        card
      )}
    </li>
  )
}

export { CardList, CardListGroup, CardListItem }
export type { CardListProps, CardListGroupProps, CardListItemProps }
