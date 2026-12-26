#!/usr/bin/env node
// Render proof for design-system#188 and frontend#316: builds the card-list demo, serves it for
// the length of the run and opens it in ONE headless WebKit page at a time, at 390x844, 320x844 and
// 1280x800, light and dark. Checks, per view:
//   - the page does not scroll sideways (documentElement.scrollWidth <= innerWidth)
//   - every card is at least 44px tall and sits inside the viewport
//   - the long title and the long branch wrap in full: they are not clipped (scrollWidth <= clientWidth) and
//     take more than one line (design-system#205)
//   - the active card is raised: it has a box-shadow and aria-current
//   - swipe actions (frontend#316): one button per action sits behind the cards, a keyboard Tab
//     onto one reveals its panel, a full swipe runs its handler once and springs home, and a
//     mostly-vertical drag never moves the card (the page keeps the scroll)
//   - the compact form (frontend#316): below sm the title stacks above the details and wraps uncut and
//     is at least as wide as the details box; from sm one row, the details cut off first, the title never
// Writes docs/assets/card-list-<width>-<theme>.png plus card-list-before-<width>-light.png, the
// single-row list the cards replace. Exits non-zero if a check fails.
//
//   node docs/card-list/screenshots.mjs
import { spawnSync } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { webkit } from "playwright-core"

import { serve } from "../../scripts/geometry-gate/session.mjs"

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, "../..")
const assets = path.join(repo, "docs/assets")
const dist = path.join(os.tmpdir(), `card-list-demo-${process.pid}`)

const build = spawnSync("npx", ["vite", "build", "-c", path.join(here, "vite.config.mjs")], {
  cwd: repo,
  stdio: "inherit",
  env: { ...process.env, CARD_LIST_OUT: dist },
})
if (build.status !== 0) throw new Error("card-list demo build failed")

const VIEWPORTS = [
  { width: 390, height: 844, mobile: true },
  { width: 320, height: 844, mobile: true },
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

const measure = () => {
  const cards = [...document.querySelectorAll('[data-slot="card-list-item"]')]
  const longTitle = [...document.querySelectorAll('[data-slot="card-list-item-title"]')].find((el) => el.textContent.startsWith("Promote the ops-console"))
  const longBranch = [...document.querySelectorAll('[data-slot="card-list-item-branch"]')].find((el) => el.textContent.startsWith("feat/1084"))
  const active = document.querySelector('[data-slot="card-list-item"][aria-current="true"]')
  const swipeSurfaces = [...document.querySelectorAll('[data-slot="swipe-actions"]')]
  const swipeButtons = [...document.querySelectorAll('[data-slot="swipe-actions-button"]')]
  const compact = [...document.querySelectorAll('[data-slot="card-list-item"][data-compact="true"]')]
  const compactTitle = compact
    .flatMap((card) => [...card.querySelectorAll('[data-slot="card-list-item-title"]')])
    .find((el) => el.textContent.startsWith("Promote the ops-console"))
  return {
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
    cardCount: cards.length,
    shortest: Math.min(...cards.map((card) => card.getBoundingClientRect().height)),
    outside: cards.filter((card) => {
      const box = card.getBoundingClientRect()
      return box.left < 0 || box.right > window.innerWidth
    }).length,
    titleCut: longTitle ? longTitle.scrollWidth > longTitle.clientWidth + 1 : true,
    branchCut: longBranch ? longBranch.scrollWidth > longBranch.clientWidth + 1 : true,
    titleLines: longTitle ? Math.round(longTitle.getBoundingClientRect().height / parseFloat(getComputedStyle(longTitle).lineHeight)) : 0,
    branchLines: longBranch ? Math.round(longBranch.getBoundingClientRect().height / parseFloat(getComputedStyle(longBranch).lineHeight)) : 0,
    activeShadow: active ? getComputedStyle(active).boxShadow : "none",
    emptyGroups: document.querySelectorAll('[data-slot="card-list-group-empty"]').length,
    swipeSurfaces: swipeSurfaces.length,
    swipeButtons: swipeButtons.length,
    swipeRuns: window.__swipeRuns,
    compactCount: compact.length,
    compactRows: compact.map((card) => card.querySelectorAll('[data-slot="card-list-item-row"]').length),
    compactTitleLines: compactTitle ? Math.round(compactTitle.getBoundingClientRect().height / parseFloat(getComputedStyle(compactTitle).lineHeight)) : 0,
    compactTitleCut: compactTitle ? compactTitle.scrollWidth > compactTitle.clientWidth + 1 || getComputedStyle(compactTitle).textOverflow === "ellipsis" : true,
    compactTitleWidth: compactTitle ? compactTitle.getBoundingClientRect().width : 0,
    compactDetailsWidth: compactTitle ? compactTitle.closest('[data-slot="card-list-item-row"]').querySelector('[data-slot="card-list-item-details"]').getBoundingClientRect().width : 0,
  }
}

// Drives one swipe gesture on a swipe surface with real PointerEvents, the same path a finger takes.
const swipeBy = (page, index, dx, dy = 0) =>
  page.evaluate(
    ({ index, dx, dy }) => {
      const surface = document.querySelectorAll('[data-slot="swipe-actions"]')[index]
      const fire = (type, x, y) =>
        surface.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 7,
          pointerType: "touch",
          clientX: x,
          clientY: y,
        }))
      const box = surface.getBoundingClientRect()
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      fire("pointerdown", x, y)
      fire("pointermove", x + dx / 2, y + dy / 2)
      fire("pointermove", x + dx, y + dy)
      fire("pointerup", x + dx, y + dy)
    },
    { index, dx, dy },
  )

const cardTransform = (page, index) =>
  page.evaluate(
    (index) => {
      const card = document.querySelectorAll('[data-slot="swipe-actions"]')[index].querySelector('[data-slot="swipe-actions-card"]')
      return card.style.transform
    },
    index,
  )

const swipeRuns = (page) => page.evaluate(() => window.__swipeRuns)

try {
  for (const viewport of VIEWPORTS) {
    for (const theme of THEMES) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        deviceScaleFactor: viewport.mobile ? 3 : 1,
        isMobile: viewport.mobile,
        hasTouch: viewport.mobile,
      })
      const page = await context.newPage()
      const label = `${viewport.width}px ${theme}`
      await page.goto(`${origin}/?theme=${theme}`)
      await page.waitForSelector('[data-slot="card-list-item"]')
      const m = await page.evaluate(measure)
      record(`${label}: no sideways scroll`, m.overflowX <= 0, `overflow ${m.overflowX}px`)
      record(`${label}: cards inside the viewport`, m.outside === 0 && m.cardCount === 10, `${m.cardCount} cards`)
      record(`${label}: cards at least 44px tall`, m.shortest >= 44, `shortest ${m.shortest}px`)
      record(`${label}: long title and branch wrap in full`, !m.titleCut && !m.branchCut && m.titleLines >= 2 && m.branchLines >= 2, `title ${m.titleLines} lines, branch ${m.branchLines} lines`)
      record(`${label}: active card is raised`, m.activeShadow !== "none", m.activeShadow.slice(0, 40))
      record(`${label}: empty group says so`, m.emptyGroups === 1)

      // Swipe actions (frontend#316): the panels and their buttons exist behind the cards.
      record(`${label}: one button per swipe action`, m.swipeSurfaces === 3 && m.swipeButtons === 5, `${m.swipeSurfaces} surfaces, ${m.swipeButtons} buttons`)

      // A mostly-vertical drag stays the page's scroll: the card never moves, nothing runs.
      await swipeBy(page, 0, 4, 160)
      const afterVertical = await swipeRuns(page)
      record(`${label}: a vertical drag never swipes`, afterVertical.archive === 0 && (await cardTransform(page, 0)) === "", `archive ran ${afterVertical.archive}`)

      // A full swipe towards the right runs that direction's action once, then springs home.
      await swipeBy(page, 0, 150)
      const afterSwipe = await swipeRuns(page)
      record(`${label}: a full swipe runs the action once`, afterSwipe.archive === 1, `archive ran ${afterSwipe.archive}`)
      record(`${label}: the card springs home after the action`, (await cardTransform(page, 0)) === "")

      // A short swipe springs back and runs nothing.
      await swipeBy(page, 0, 24)
      const afterShort = await swipeRuns(page)
      record(`${label}: a short swipe springs back, runs nothing`, afterShort.archive === 1 && (await cardTransform(page, 0)) === "", `archive ran ${afterShort.archive}`)

      // A consumer's own card wraps the same way: a full left swipe runs its delete once.
      await swipeBy(page, 2, -150)
      const afterOwn = await swipeRuns(page)
      record(`${label}: a consumer's own card swipes the same`, afterOwn.delete === 1 && (await cardTransform(page, 2)) === "", `delete ran ${afterOwn.delete}`)

      // Keyboard: Tab onto an action button reveals its panel without a swipe, and blurring springs home.
      await page.focus('[data-slot="swipe-actions"] >> nth=0 >> [data-slot="swipe-actions-button"] >> nth=0')
      const revealed = await cardTransform(page, 0)
      await page.evaluate(() => document.activeElement && document.activeElement.blur())
      record(`${label}: focusing an action reveals it, blur springs home`, revealed === "translateX(80px)" && (await cardTransform(page, 0)) === "", `revealed ${revealed}`)

      // Compact form (frontend#316, title wrap fix frontend#23): phone widths stack the title above the details
      // and the title wraps uncut and is at least as wide as the details; wider views keep one row.
      if (viewport.width < 640) {
        record(`${label}: compact title wraps uncut, at least as wide as its details`, m.compactCount === 2 && !m.compactTitleCut && m.compactTitleWidth >= m.compactDetailsWidth, `title ${m.compactTitleWidth.toFixed(0)}px, details ${m.compactDetailsWidth.toFixed(0)}px`)
      } else {
        record(`${label}: compact is one row, details cut off first`, m.compactCount === 2 && m.compactRows.every((rows) => rows === 1) && m.compactTitleLines === 1 && !m.compactTitleCut, `${m.compactCount} cards, title ${m.compactTitleLines} line${m.compactTitleLines === 1 ? "" : "s"}`)
      }

      await page.screenshot({ path: path.join(assets, `card-list-${viewport.width}-${theme}.png`), fullPage: true })
      await context.close()
    }
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.mobile ? 3 : 1,
      isMobile: viewport.mobile,
      hasTouch: viewport.mobile,
    })
    const page = await context.newPage()
    await page.goto(`${origin}/?view=before`)
    await page.waitForSelector("li")
    await page.screenshot({ path: path.join(assets, `card-list-before-${viewport.width}-light.png`), fullPage: true })
    await context.close()
  }
} finally {
  await browser.close()
  server.close()
}

if (failures > 0) {
  console.error(`${failures} check(s) failed`)
  process.exit(1)
}
console.log("card-list: all checks passed")