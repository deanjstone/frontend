"use client"

import * as React from "react"
import { AppWindowIcon } from "lucide-react"
import { cn } from "cn"

import { renderAnchor, type RenderLink } from "@/lib/nav-link"

type AppTile = {
  /** Stable key for the tile. */
  id: string
  /** The app's name, the tile's heading. */
  name: string
  /** Where the tile goes. A full URL, another origin included, is followed as a normal link. */
  href: string
  /** A short line under the name, clamped to two lines so tiles in a row stay the same height. */
  description?: string
  /** The app's icon. A neutral app-window icon is drawn when it is left out, so every tile shows one. */
  icon?: React.ReactNode
  /** Marks the current app: the tile gets `aria-current="page"` and a stronger outline. `switcherApps()` sets it. */
  current?: boolean
}

type AppTileGridProps = Omit<React.ComponentProps<"ul">, "children"> & {
  /** The apps, in order. The links registry's `switcherApps()` fits as it is; add an `icon` to each if wanted. */
  apps: readonly AppTile[]
  /** Renders each tile's link through the app's router. Defaults to a plain anchor, which follows another origin normally. */
  renderLink?: RenderLink
}

/**
 * A launcher grid of app tiles: two columns on a phone, three from 640px and four from 1024px. Each
 * tile is one link carrying an icon, the app's name and a short description clamped to two lines, so
 * every tile in a row is the same height. The list is the consumer's, normally from the links
 * registry (`switcherApps()`).
 */
function AppTileGrid({ apps, renderLink = renderAnchor, className, ...props }: AppTileGridProps) {
  return (
    <ul
      data-slot="app-tile-grid"
      role="list"
      className={cn("grid min-w-0 auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", className)}
      {...props}
    >
      {apps.map((app) => {
        const linkProps = {
          href: app.href,
          "data-slot": "app-tile-grid-link",
          "aria-current": app.current ? "page" : undefined,
          className: cn(
            "flex h-full min-h-11 w-full min-w-0 flex-col gap-2 rounded-xl bg-card p-3 text-left text-card-foreground ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted active:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
            app.current && "ring-primary/40",
          ),
          children: (
            <>
              <span
                data-slot="app-tile-grid-icon"
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg]:size-5 [&_svg]:shrink-0"
              >
                {app.icon ?? <AppWindowIcon aria-hidden="true" />}
              </span>
              <span data-slot="app-tile-grid-name" className="min-w-0 text-sm font-medium wrap-anywhere">
                {app.name}
              </span>
              {app.description ? (
                <span
                  data-slot="app-tile-grid-description"
                  className="line-clamp-2 min-w-0 text-xs text-muted-foreground wrap-anywhere"
                >
                  {app.description}
                </span>
              ) : null}
            </>
          ),
        }
        return (
          <li key={app.id} data-slot="app-tile-grid-item" className="flex min-w-0">
            {renderLink(linkProps)}
          </li>
        )
      })}
    </ul>
  )
}

export { AppTileGrid }
export type { AppTile, AppTileGridProps }
