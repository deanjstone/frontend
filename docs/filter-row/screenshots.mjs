#!/usr/bin/env node
// Render and focus proof for frontend#317: builds the filter-row demo, serves it for the length of
// the run and opens it in ONE headless page at a time, at 390x844 and 1280x800, light and dark.
// Checks, per view (WebKit):
//   - the page does not scroll sideways (documentElement.scrollWidth <= innerWidth)
//   - the row fits: with four filters every chip and the magnifier sit inside the viewport
//   - pressing the magnifier opens the field and focus moves into it, and the chips are gone
//   - typing narrows the results, and the count follows
//   - closing the field returns to the chips and focus moves back to the magnifier
//   - the search text shows as a chip ahead of the filters, so active text is never hidden
//   - with ?extra=1 (seven filters) the row scrolls sideways under its own overflow and the page
//     still does not
// Writes docs/assets/filter-row-<width>-<theme>.png. Exits non-zero if a check fails.
//
// WebKit headless does not report `pointer: coarse` for an emulated phone, so the 44px floor checks
// run in a Chromium page (hasTouch + isMobile, which does) at 390px; WebKit reports the pointer it
// sees.
//
//   node docs/filter-row/screenshots.mjs
import { spawnSync } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, webkit } from "playwright-core"

import { serve } from "../../scripts/geometry-gate/session.mjs"

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, "../..")
const assets = path.join(repo, "docs/assets")
const dist = path.join(os.tmpdir(), `filter-row-demo-${process.pid}`)

const build = spawnSync("npx", ["vite", "build", "-c", path.join(here, "vite.config.mjs")], {
  cwd: repo,
  stdio: "inherit",
  env: { ...process.env, FILTER_ROW_OUT: dist },
})
if (build.status !== 0) throw new Error("filter-row demo build failed")

const VIEWPORTS = [
  { width: 390, height: 844, mobile: true },
  { width: 1280, height: 800, mobile: false },
]
const THEMES = ["light", "dark"]

const { server, origin } = await serve(dist)
const webkitBrowser = await webkit.launch()
const chromiumBrowser = await chromium.launch()
let failures = 0
const record = (name, ok, detail = "") => {
  if (!ok) failures++
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`)
}

const url = (theme, extra = "") => `${origin}/?theme=${theme}${extra}`

const openContext = (browser, viewport) =>
  browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: viewport.mobile ? 3 : 1,
    isMobile: viewport.mobile,
    hasTouch: viewport.mobile,
  })

// The row's own measurements, read in the page. While the field is open there is no chip list.
const measureRow = () => {
  const row = document.querySelector('[data-slot="filter-row"]')
  const list = row.querySelector("ul")
  const chips = list ? [...list.querySelectorAll("button")].map((button) => {
    const rect = button.getBoundingClientRect()
    return { left: rect.left, right: rect.right, height: rect.height, text: button.textContent }
  }) : []
  return {
    innerWidth: window.innerWidth,
    chips,
    listScrollsSideways: list ? list.scrollWidth - list.clientWidth : 0,
    activeLabel: document.activeElement.getAttribute("aria-label"),
    activeTag: document.activeElement.tagName.toLowerCase(),
  }
}

try {
  for (const viewport of VIEWPORTS) {
    for (const theme of THEMES) {
      const context = await openContext(webkitBrowser, viewport)
      const page = await context.newPage()
      const label = `${viewport.width}px ${theme}`
      await page.goto(url(theme))
      await page.waitForSelector('[data-slot="filter-row"]')

      const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      record(`${label}: no sideways page scroll`, sideways <= 0, `overflow ${sideways}px`)

      let m = await page.evaluate(measureRow)
      record(`${label}: four filter chips in the row`, m.chips.length === 4, `${m.chips.length} chips`)
      const fits = m.chips.every((chip) => chip.left >= 0 && chip.right <= m.innerWidth)
      record(`${label}: the row fits, every chip inside the viewport`, fits, m.chips.map((chip) => Math.round(chip.right)).join(","))
      const magnifier = await page.evaluate(() => {
        const row = document.querySelector('[data-slot="filter-row"]')
        const rect = row.lastElementChild.getBoundingClientRect()
        return { left: rect.left, right: rect.right }
      })
      record(`${label}: the magnifier sits inside the viewport`, magnifier.left >= 0 && magnifier.right <= m.innerWidth, `${Math.round(magnifier.right)}/${m.innerWidth}`)

      // Open: focus moves into the field; the chips are gone.
      await page.getByRole("button", { name: "Search" }).click()
      m = await page.evaluate(measureRow)
      record(`${label}: focus moves into the field on open`, m.activeLabel === "Search" && m.activeTag === "input", `${m.activeTag} ${m.activeLabel}`)
      record(`${label}: the chips are gone while open`, (await page.locator('[data-slot="filter-row"] ul').count()) === 0)

      // Typing narrows the results: "card" -> 2 of 8 ("Fix the promotion card", "Approve the deploy card").
      await page.getByRole("searchbox", { name: "Search" }).fill("card")
      record(`${label}: typing narrows the results`, (await page.getByTestId("count").textContent()) === "2 of 8", String(await page.getByTestId("count").textContent()))

      // Close: focus moves back to the magnifier; the text shows as a chip ahead of the filters.
      await page.getByRole("button", { name: "Close search" }).click()
      m = await page.evaluate(measureRow)
      record(`${label}: focus moves back to the magnifier on close`, m.activeLabel === "Search" && m.activeTag === "button", `${m.activeTag} ${m.activeLabel}`)
      record(`${label}: the active search text shows as a chip ahead of the filters`, m.chips[0]?.text.includes("card") === true && m.chips.length === 5, `${m.chips.length} chips: ${m.chips.map((chip) => chip.text).join("|")}`)

      // Reopen on that chip, then clear it from the field and close again: the sign is gone with the text.
      await page.getByRole("button", { name: "Search: card" }).click()
      await page.getByRole("searchbox", { name: "Search" }).fill("")
      await page.getByRole("button", { name: "Close search" }).click()
      m = await page.evaluate(measureRow)
      record(`${label}: clearing the text clears the chip`, m.chips.length === 4, `${m.chips.length} chips`)

      await page.screenshot({ path: path.join(assets, `filter-row-${viewport.width}-${theme}.png`), fullPage: true })

      // Extra filters: the narrow row scrolls sideways under its own overflow, the page does not.
      // At 1280px the row has the room, so seven filters need no scroll: the row still fits.
      if (theme === "light") {
        await page.goto(url("light", "&extra=1"))
        await page.waitForSelector('[data-slot="filter-row"]')
        const extraSideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        m = await page.evaluate(measureRow)
        if (viewport.width < 768) {
          record(`${label}: extra filters scroll sideways in the row`, m.listScrollsSideways > 0, `${m.listScrollsSideways}px`)
        } else {
          record(`${label}: seven filters still fit the row`, m.listScrollsSideways === 0, `${m.listScrollsSideways}px`)
        }
        record(`${label}: the page still does not scroll sideways`, extraSideways <= 0, `overflow ${extraSideways}px`)
      }
      await context.close()
    }
  }

  // Under a coarse pointer, in Chromium (hasTouch + isMobile reports `pointer: coarse`), at 390px:
  // the chips, the magnifier and the field are 44px tall, with 16px text so iOS does not zoom.
  const phone = { width: 390, height: 844, mobile: true }
  const context = await openContext(chromiumBrowser, phone)
  const page = await context.newPage()
  await page.goto(url("light"))
  await page.waitForSelector('[data-slot="filter-row"]')

  const measureSizes = () => {
    const size = (el) => {
      const rect = el.getBoundingClientRect()
      return { height: Math.round(rect.height), font: parseFloat(getComputedStyle(el).fontSize) }
    }
    const row = document.querySelector('[data-slot="filter-row"]')
    const magnifier = row.querySelector('button[aria-label="Search"]')
    return {
      coarse: window.matchMedia("(pointer: coarse)").matches,
      chips: [...row.querySelectorAll("ul button")].map(size),
      magnifier: size(magnifier),
    }
  }

  let sizes = await page.evaluate(measureSizes)
  record("coarse pointer: the page reports pointer: coarse", sizes.coarse)
  record("coarse pointer: every chip is 44px tall with 16px text", sizes.chips.every((s) => s.height >= 43.5 && s.font >= 16), sizes.chips.map((s) => `${s.height}px/${s.font}`).join(","))
  record("coarse pointer: the magnifier is 44x44", sizes.magnifier.height >= 43.5 && sizes.magnifier.height <= 45, `${sizes.magnifier.height}px`)

  await page.getByRole("button", { name: "Search" }).click()
  const field = await page.evaluate(() => {
    const el = document.querySelector('[data-slot="filter-row"] input')
    const rect = el.getBoundingClientRect()
    return { height: Math.round(rect.height), font: parseFloat(getComputedStyle(el).fontSize) }
  })
  record("coarse pointer: the field is 44px tall with 16px text", field.height >= 43.5 && field.font >= 16, `${field.height}px/${field.font}`)
  await context.close()
} finally {
  await webkitBrowser.close()
  await chromiumBrowser.close()
  server.close()
}

if (failures > 0) {
  console.error(`${failures} check(s) failed`)
  process.exit(1)
}
console.log("filter-row: all checks passed")