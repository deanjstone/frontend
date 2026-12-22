#!/usr/bin/env node
// Render and behaviour proof for frontend#319: builds the reading-theme demo, serves it for
// the length of the run and opens it in ONE headless page at a time at 390x844 and 1280x800,
// for each of the four reading themes (light, sepia, dark, night). Checks per view:
//   - the <head> init script sets data-reading-theme from the cookie before the body parses
//     (window.__readingThemeAtParse), so first paint never shows another theme
//   - the page background and text compute to the reading theme's tokens
//   - the app shell's top bar, tab bar and a card inherit the reading theme's tokens
//   - the reading card's top padding equals its side padding (16px at 390, 24px at 1280)
//   - an open sheet and an open dialog compute to the reading theme's popover colours
//   - the page does not scroll sideways
// Writes docs/assets/reading-theme-<width>-<theme>.png. Exits non-zero if a check fails.
//
//   node docs/reading-theme/screenshots.mjs
import { spawnSync } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { webkit } from "playwright-core"

import { serve } from "../../scripts/geometry-gate/session.mjs"
import { READING_THEMES, READING_TOKENS } from "../../scripts/theme/reading-theme.mjs"

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, "../..")
const assets = path.join(repo, "docs/assets")
const dist = path.join(os.tmpdir(), `reading-theme-demo-${process.pid}`)

const build = spawnSync("npx", ["vite", "build", "-c", path.join(here, "vite.config.mjs")], {
  cwd: repo,
  stdio: "inherit",
  env: { ...process.env, READING_THEME_OUT: dist },
})
if (build.status !== 0) throw new Error("reading-theme demo build failed")

const VIEWPORTS = [
  { width: 390, height: 844, mobile: true, padding: 16 },
  { width: 1280, height: 800, mobile: false, padding: 24 },
]

const rgb = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return `rgb(${r}, ${g}, ${b})`
}

// Custom properties come back as the browser serializes them (#fff for #ffffff).
const normHex = (value) => {
  const hex = value.trim().toLowerCase()
  return /^#[0-9a-f]{3}$/.test(hex) ? `#${[...hex.slice(1)].map((c) => c + c).join("")}` : hex
}
const sameToken = (actual, expected) => actual !== null && normHex(actual) === expected.toLowerCase()

const { server, origin } = await serve(dist)
const browser = await webkit.launch()
let failures = 0
const record = (name, ok, detail = "") => {
  if (!ok) failures++
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`)
}

try {
  for (const viewport of VIEWPORTS) {
    for (const theme of READING_THEMES) {
      const tokens = READING_TOKENS[theme]
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: viewport.mobile ? 3 : 1,
        isMobile: viewport.mobile,
        hasTouch: viewport.mobile,
      })
      await context.addCookies([{ name: "ds-reading-theme", value: theme, url: origin }])
      const page = await context.newPage()
      const label = `${viewport.width}px ${theme}`
      await page.goto(origin)
      await page.waitForSelector('[data-slot="reading-card"]')

      const state = await page.evaluate(() => {
        const root = document.documentElement
        const style = getComputedStyle(root)
        const shell = (slot) => document.querySelector(`[data-slot="${slot}"]`)
        const card = shell("card")
        const reading = shell("reading-card")
        const readingStyle = getComputedStyle(reading)
        const headerStyle = getComputedStyle(shell("app-shell-header"))
        const tabbar = shell("app-shell-tabbar")
        const tabbarStyle = tabbar ? getComputedStyle(tabbar) : null
        return {
          atParse: window.__readingThemeAtParse,
          attr: root.getAttribute("data-reading-theme"),
          bodyBackground: getComputedStyle(document.body).backgroundColor,
          bodyColor: getComputedStyle(document.body).color,
          background: style.getPropertyValue("--background").trim(),
          foreground: style.getPropertyValue("--foreground").trim(),
          headerBackground: headerStyle.getPropertyValue("--background").trim(),
          tabbarBackground: tabbarStyle ? tabbarStyle.getPropertyValue("--background").trim() : null,
          cardBackground: card ? getComputedStyle(card).backgroundColor : null,
          cardToken: style.getPropertyValue("--card").trim(),
          readingPadding: {
            top: parseFloat(readingStyle.paddingTop),
            left: parseFloat(readingStyle.paddingLeft),
            right: parseFloat(readingStyle.paddingRight),
          },
          popoverToken: style.getPropertyValue("--popover").trim(),
          sideways: document.documentElement.scrollWidth - window.innerWidth,
        }
      })

      record(`${label}: the head init script sets the reading theme before the body parses`, state.atParse === theme && state.attr === theme, `${state.atParse}/${state.attr}`)
      record(`${label}: the page paints the reading theme's background and text`, state.bodyBackground === rgb(tokens.background) && state.bodyColor === rgb(tokens.foreground), `${state.bodyBackground} / ${state.bodyColor}`)
      record(`${label}: the root exposes the reading tokens`, sameToken(state.background, tokens.background) && sameToken(state.foreground, tokens.foreground), `${state.background} / ${state.foreground}`)
      record(`${label}: the top bar and tab bar inherit the reading theme`, sameToken(state.headerBackground, tokens.background) && (viewport.width >= 1024 ? state.tabbarBackground === null || sameToken(state.tabbarBackground, tokens.background) : sameToken(state.tabbarBackground, tokens.background)), `header ${state.headerBackground}, tabbar ${state.tabbarBackground}`)
      record(`${label}: a card uses the reading theme's card colour`, state.cardBackground === rgb(tokens.card), `${state.cardBackground}`)
      record(`${label}: the reading card's top padding equals its side padding`, state.readingPadding.top === state.readingPadding.left && state.readingPadding.top === state.readingPadding.right && state.readingPadding.top === viewport.padding, JSON.stringify(state.readingPadding))
      record(`${label}: the page does not scroll sideways`, state.sideways <= 0, `${state.sideways}px`)

      await page.screenshot({ path: path.join(assets, `reading-theme-${viewport.width}-${theme}.png`), fullPage: true })

      // The sheet opens over the page and still computes to the reading theme's popover ground.
      await page.getByRole("button", { name: "Open sheet" }).click()
      await page.waitForSelector('[data-slot="dialog-content"]')
      const sheet = await page.evaluate(() => {
        const node = document.querySelector('[data-slot="dialog-content"]')
        return { background: getComputedStyle(node).backgroundColor, title: node.textContent }
      })
      record(`${label}: an open sheet follows the reading theme`, sheet.title.includes("A portalled sheet") && sheet.background === rgb(tokens.popover), sheet.background)
      await page.keyboard.press("Escape")
      await page.waitForSelector('[data-slot="dialog-content"]', { state: "detached" })

      await page.getByRole("button", { name: "Open dialog" }).click()
      await page.waitForSelector('[data-slot="dialog-content"]')
      const dialog = await page.evaluate(() => {
        const node = document.querySelector('[data-slot="dialog-content"]')
        return { background: getComputedStyle(node).backgroundColor, title: node.textContent }
      })
      record(`${label}: an open dialog follows the reading theme`, dialog.title.includes("A portalled dialog") && dialog.background === rgb(tokens.popover), dialog.background)
      await page.keyboard.press("Escape")
      await page.waitForSelector('[data-slot="dialog-content"]', { state: "detached" })

      await context.close()
    }
  }
} finally {
  await browser.close()
  server.close()
}

if (failures > 0) {
  console.error(`${failures} check(s) failed`)
  process.exit(1)
}
console.log("reading-theme: all checks passed")
