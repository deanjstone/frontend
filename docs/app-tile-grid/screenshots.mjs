#!/usr/bin/env node
// Render proof for frontend#318: builds the app-tile-grid demo, serves it for the length of the
// run and opens it in ONE headless WebKit page at a time, at 390x844 and 1280x800, light and dark.
// Checks, per view:
//   - the page does not scroll sideways (documentElement.scrollWidth <= innerWidth)
//   - two grid columns at 390px and four at 1280px
//   - every tile is one anchor link inside the viewport, showing an icon, name and description,
//     and the link fills its tile
//   - the long description is clamped to two lines and tiles in each row are the same height
//   - every tile is at least 44px tall, the current app carries aria-current="page", and the
//     grid includes a link to another origin
// It also clicks the cross-origin Stockade tile in one page (with that origin intercepted locally)
// and checks the browser navigates to it as a normal link.
// Writes docs/assets/app-tile-grid-<width>-<theme>.png. Exits non-zero if a check fails.
//
//   node docs/app-tile-grid/screenshots.mjs
import { spawnSync } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { webkit } from "playwright-core"

import { serve } from "../../scripts/geometry-gate/session.mjs"

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, "../..")
const assets = path.join(repo, "docs/assets")
const dist = path.join(os.tmpdir(), `app-tile-grid-demo-${process.pid}`)

const build = spawnSync("npx", ["vite", "build", "-c", path.join(here, "vite.config.mjs")], {
  cwd: repo,
  stdio: "inherit",
  env: { ...process.env, APP_TILE_GRID_OUT: dist },
})
if (build.status !== 0) throw new Error("app-tile-grid demo build failed")

const VIEWPORTS = [
  { width: 390, height: 844, mobile: true },
  { width: 1280, height: 800, mobile: false },
]
const THEMES = ["light", "dark"]

const { server, origin } = await serve(dist)
const browser = await webkit.launch()
let failures = 0
const record = (name, ok, detail = "") => {
  if (!ok) failures++
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`)
}

const url = (theme) => `${origin}/?theme=${theme}`

const openContext = (viewport) =>
  browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.mobile ? 3 : 1,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
  })

const measure = () => {
  const grid = document.querySelector('[data-slot="app-tile-grid"]')
  const items = [...document.querySelectorAll('[data-slot="app-tile-grid-item"]')]
  const links = items.map((item) => item.querySelector('[data-slot="app-tile-grid-link"]'))
  const long = [...document.querySelectorAll('[data-slot="app-tile-grid-description"]')].find((el) =>
    el.textContent.startsWith("Issues, PRs"),
  )
  const rows = new Map()
  for (const item of items) {
    const box = item.getBoundingClientRect()
    const key = Math.round(box.top)
    rows.set(key, [...(rows.get(key) ?? []), box.height])
  }
  const lineHeight = long ? parseFloat(getComputedStyle(long).lineHeight) : 0
  return {
    innerWidth: window.innerWidth,
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
    columns: getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length,
    count: items.length,
    outside: items.filter((item) => {
      const box = item.getBoundingClientRect()
      return box.left < 0 || box.right > window.innerWidth
    }).length,
    shortest: Math.min(...items.map((item) => item.getBoundingClientRect().height)),
    linksFill: items.every((item, index) => {
      const link = links[index]
      if (!link) return false
      const a = item.getBoundingClientRect()
      const b = link.getBoundingClientRect()
      return Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5
    }),
    anchors: links.every((link) => link && link.tagName === "A" && link.getAttribute("href")),
    icons: items.filter((item) => item.querySelector('[data-slot="app-tile-grid-icon"] svg')).length,
    names: items.filter((item) => (item.querySelector('[data-slot="app-tile-grid-name"]')?.textContent ?? "").length > 0).length,
    descriptions: document.querySelectorAll('[data-slot="app-tile-grid-description"]').length,
    rowsEqual: [...rows.values()].every((heights) => Math.max(...heights) - Math.min(...heights) < 0.5),
    rowSizes: [...rows.values()].map((heights) => Math.round(heights[0])).join(","),
    longLines: long ? Math.round(long.getBoundingClientRect().height / lineHeight) : 0,
    longClamped: long ? long.scrollHeight > long.clientHeight + 1 : false,
    current: document.querySelectorAll('[aria-current="page"]').length,
    crossOrigin: links.some((link) => new URL(link.href).origin !== window.location.origin),
  }
}

try {
  for (const viewport of VIEWPORTS) {
    for (const theme of THEMES) {
      const context = await openContext(viewport)
      const page = await context.newPage()
      const label = `${viewport.width}px ${theme}`
      await page.goto(url(theme))
      await page.waitForSelector('[data-slot="app-tile-grid"]')
      const m = await page.evaluate(measure)

      record(`${label}: no sideways page scroll`, m.overflowX <= 0, `overflow ${m.overflowX}px`)
      const expectedColumns = viewport.width < 640 ? 2 : viewport.width < 1024 ? 3 : 4
      record(`${label}: ${expectedColumns} grid columns`, m.columns === expectedColumns, `${m.columns} columns`)
      record(`${label}: every tile is inside the viewport`, m.outside === 0 && m.count === 10, `${m.count} tiles`)
      record(`${label}: every tile is one anchor that fills its tile`, m.anchors && m.linksFill)
      record(`${label}: every tile shows an icon, name and description`, m.icons === m.count && m.names === m.count && m.descriptions === m.count, `${m.icons} icons, ${m.names} names, ${m.descriptions} descriptions`)
      record(`${label}: the long description is clamped to two lines`, m.longLines === 2 && m.longClamped, `${m.longLines} lines, clamped ${m.longClamped}`)
      record(`${label}: tiles in each row are the same height`, m.rowsEqual, `heights ${m.rowSizes}`)
      record(`${label}: every tile is at least 44px tall`, m.shortest >= 44, `shortest ${Math.round(m.shortest)}px`)
      record(`${label}: the current app is marked`, m.current === 1, `${m.current} marked`)
      record(`${label}: the grid includes a link to another origin`, m.crossOrigin)

      await page.screenshot({ path: path.join(assets, `app-tile-grid-${viewport.width}-${theme}.png`), fullPage: true })
      await context.close()
    }
  }

  // A cross-origin tile is an ordinary link: clicking it navigates the page to that origin.
  const navContext = await openContext(VIEWPORTS[0])
  const navPage = await navContext.newPage()
  await navPage.goto(url("light"))
  await navPage.waitForSelector('[data-slot="app-tile-grid"]')
  const stockadeLink = navPage.getByRole("link", { name: /Stockade/ })
  const stockadeOrigin = new URL(await stockadeLink.getAttribute("href")).origin
  await navContext.route(`${stockadeOrigin}/**`, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Stockade</title><h1>Stockade</h1>" }),
  )
  await stockadeLink.click()
  await navPage.waitForURL(`${stockadeOrigin}/**`)
  record(
    "clicking a link to another origin navigates as a normal link",
    new URL(navPage.url()).origin === stockadeOrigin,
    navPage.url(),
  )
  await navContext.close()
} finally {
  await browser.close()
  server.close()
}

if (failures > 0) {
  console.error(`${failures} check(s) failed`)
  process.exit(1)
}
console.log("app-tile-grid: all checks passed")
