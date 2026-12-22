// @vitest-environment node

import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import { applyReadingTheme, READING_THEMES, READING_TOKENS, readingThemeCss } from "../scripts/theme/reading-theme.mjs"
import { TOKEN_MAP, contrastRatio } from "../scripts/theme/extract-t3.mjs"
import { STATUS_ROLES, STATUS_WASH } from "../scripts/theme/status.mjs"

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8")
const registry = JSON.parse(read("../registry.json"))
const item = registry.items.find((entry: { name: string }) => entry.name === "theme-reading")
const builtItem = JSON.parse(read("../r/theme-reading.json"))
const themeItem = registry.items.find((entry: { name: string }) => entry.name === "theme")
const dsItem = registry.items.find((entry: { name: string }) => entry.name === "theme-ds")
const tokensCss = read("../theme/tokens.css")

type Tokens = Record<string, string>

const channels = (color: string): number[] => {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)
  if (hex) return [0, 2, 4].map((at) => parseInt(hex[1].slice(at, at + 2), 16))
  const rgb = /^rgba?\(([^)]*)\)$/.exec(color)
  if (rgb) return rgb[1].split(",").slice(0, 3).map(Number)
  throw new Error(`need a hex or rgb() colour, got ${color}`)
}

const over = (color: string, alpha: number, ground: string) => {
  const [front, back] = [channels(color), channels(ground)]
  return `#${front.map((value, at) => Math.round(value * alpha + back[at] * (1 - alpha)).toString(16).padStart(2, "0")).join("")}`
}

const alphaOf = (color: string) => Number(/,\s*([\d.]+)\)$/.exec(color)?.[1] ?? 1)
const glassOver = (tokens: Tokens, ground: string) => over(tokens["glass-surface"], alphaOf(tokens["glass-surface"]), ground)
const wash = (color: string, ground: string, opacity: number) => over(color, opacity, ground)

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

type Rule = { selector: string; declarations: Record<string, string> }

const parseDeclarations = (body: string) =>
  Object.fromEntries([...body.matchAll(/(-{0,2}[a-z][a-z0-9-]*):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]))

const rulesFromCss = (css: string): Rule[] =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) =>
    selectors.split(",").map((selector) => ({ selector: selector.trim(), declarations: parseDeclarations(body) })),
  )

const rulesFromItem = (entry: { css: Record<string, Record<string, string>>; cssVars?: Record<string, Record<string, string>> }): Rule[] => {
  const rules: Rule[] = []
  if (entry.cssVars) {
    rules.push({ selector: ":root", declarations: Object.fromEntries(Object.entries(entry.cssVars.light).map(([k, v]) => [`--${k}`, v])) })
    rules.push({ selector: ".dark", declarations: Object.fromEntries(Object.entries(entry.cssVars.dark).map(([k, v]) => [`--${k}`, v])) })
  }
  for (const [selector, body] of Object.entries(entry.css)) {
    if (typeof body === "object") rules.push({ selector, declarations: body })
  }
  return rules
}

// Resolves the cascade for a root carrying the given attributes and classes.
const resolve = (rules: Rule[], attributes: Record<string, string>, classes: string[]) => {
  const resolved: Record<string, { value: string; specificity: number; order: number }> = {}
  rules.forEach(({ selector, declarations }, order) => {
    const parts = selector.match(/:root|\.dark|\[data-[a-z-]+="[^"]+"\]/g)
    if (!parts || parts.join("") !== selector) return
    const matches = parts.every((part) => {
      if (part === ":root") return true
      if (part === ".dark") return classes.includes("dark")
      const [, name, value] = /^\[([a-z-]+)="([^"]+)"\]$/.exec(part) ?? []
      return attributes[name] === value
    })
    if (!matches) return
    for (const [name, value] of Object.entries(declarations)) {
      const previous = resolved[name]
      if (!previous || parts.length >= previous.specificity) resolved[name] = { value, specificity: parts.length, order }
    }
  })
  return Object.fromEntries(Object.entries(resolved).map(([name, { value }]) => [name, value]))
}

const themeCssRules = rulesFromCss(tokensCss.replace(/@media \(prefers-contrast: more\) \{[\s\S]*?\n\}\n/, ""))
const readingRules = rulesFromItem(item)
const registryRules = [...rulesFromItem(themeItem), ...readingRules]

describe("reading theme tokens", () => {
  it("names the four reading themes in order", () => {
    expect(READING_THEMES).toEqual(["light", "sepia", "dark", "night"])
  })

  it.each(READING_THEMES)("%s defines every shadcn token, status token and reading token", (theme) => {
    const tokens = READING_TOKENS[theme]
    for (const token of [...Object.keys(TOKEN_MAP), "primary-text"]) {
      expect(tokens[token], `--${token}`).toBeDefined()
    }
    for (const role of STATUS_ROLES) {
      expect(tokens[role], `--${role}`).toBeDefined()
      expect(tokens[`${role}-foreground`], `--${role}-foreground`).toBeDefined()
    }
    for (const token of [
      "reading-bg",
      "reading-fg",
      "reading-border",
      "reading-highlight-bg",
      "reading-highlight-fg",
      "reading-highlight-border",
      "tw-prose-body",
      "tw-prose-headings",
      "tw-prose-lead",
      "tw-prose-links",
      "tw-prose-pre-bg",
    ]) {
      expect(tokens[token], `--${token}`).toBeDefined()
    }
  })

  it.each(READING_THEMES)("%s meets WCAG AA for body text and controls", (theme) => {
    const t = READING_TOKENS[theme]
    const TEXT = 4.5
    const pairs: [string, string][] = [
      ["foreground", "background"],
      ["foreground", "card"],
      ["foreground", "popover"],
      ["card-foreground", "card"],
      ["popover-foreground", "popover"],
      ["primary-foreground", "primary"],
      ["primary-text", "background"],
      ["primary-text", "card"],
      ["primary-text", "popover"],
      ["secondary-foreground", "secondary"],
      ["accent-foreground", "accent"],
      ["muted-foreground", "background"],
      ["muted-foreground", "card"],
      ["muted-foreground", "popover"],
      ["muted-foreground", "muted"],
      ["muted-foreground", "secondary"],
      ["destructive-foreground", "destructive"],
      ["destructive", "background"],
      ["destructive", "card"],
      ["sidebar-foreground", "sidebar"],
      ["sidebar-primary-foreground", "sidebar-primary"],
      ["reading-fg", "reading-bg"],
      ["tw-prose-body", "tw-prose-pre-bg"],
      ["tw-prose-links", "tw-prose-pre-bg"],
      ["tw-prose-lead", "reading-bg"],
    ]
    for (const [foreground, ground] of pairs) {
      expect(contrastRatio(t[foreground], t[ground]), `${foreground} on ${ground}`).toBeGreaterThanOrEqual(TEXT)
    }
    for (const ground of ["background", "card", "popover"]) {
      expect(contrastRatio(t.input, t[ground]), `input on ${ground}`).toBeGreaterThanOrEqual(3)
      expect(contrastRatio(t.ring, t[ground]), `ring on ${ground}`).toBeGreaterThanOrEqual(3)
    }
    for (const ground of ["muted", "popover"]) {
      expect(contrastRatio(t.input, t[ground]), `input on ${ground}`).toBeGreaterThanOrEqual(3)
      expect(contrastRatio(t.ring, t[ground]), `ring on ${ground}`).toBeGreaterThanOrEqual(3)
    }
    expect(contrastRatio(t["sidebar-ring"], t.sidebar)).toBeGreaterThanOrEqual(3)
  })

  it.each(READING_THEMES)("%s passes the status and destructive-wash pairs the components draw", (theme) => {
    const t = READING_TOKENS[theme]
    const mode = theme === "light" || theme === "sepia" ? "light" : "dark"
    for (const role of STATUS_ROLES) {
      for (const ground of ["background", "card", "popover"]) {
        expect(contrastRatio(t[role], t[ground]), `${role} on ${ground}`).toBeGreaterThanOrEqual(4.5)
      }
      const tinted = wash(t[role], t.background, STATUS_WASH[mode])
      expect(contrastRatio(t[role], tinted), `${role} on its wash`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(t[`${role}-foreground`], t[role]), `${role}-foreground`).toBeGreaterThanOrEqual(4.5)
    }
    for (const ground of ["background", "card"]) {
      const normal = wash(t.destructive, t[ground], 0.1)
      const hovered = wash(t.destructive, t[ground], 0.12)
      expect(contrastRatio(t.destructive, normal), `destructive on ${ground} wash`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(t.destructive, hovered), `destructive on ${ground} hover wash`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(READING_THEMES)("%s keeps glass bar labels legible over every page surface", (theme) => {
    const t = READING_TOKENS[theme]
    for (const ground of ["background", "card", "muted"]) {
      const bar = glassOver(t, t[ground])
      expect(contrastRatio(t.foreground, bar), `foreground over glass on ${ground}`).toBeGreaterThanOrEqual(4.5)
      expect(contrastRatio(over(t.foreground, 0.8, bar), bar), `80% foreground over glass on ${ground}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it("marks light and sepia as light colour schemes and dark and night as dark", () => {
    expect(READING_TOKENS.light["color-scheme"]).toBe("light")
    expect(READING_TOKENS.sepia["color-scheme"]).toBe("light")
    expect(READING_TOKENS.dark["color-scheme"]).toBe("dark")
    expect(READING_TOKENS.night["color-scheme"]).toBe("dark")
  })

  it("keeps the reader's four colour sets", () => {
    expect(READING_TOKENS.light["reading-bg"]).toBe("#ffffff")
    expect(READING_TOKENS.sepia["reading-bg"]).toBe("#f6efdd")
    expect(READING_TOKENS.dark["reading-bg"]).toBe("#24211e")
    expect(READING_TOKENS.night["reading-bg"]).toBe("#000000")
    expect(READING_TOKENS.sepia["reading-highlight-bg"]).toBe("#f6d57a")
    expect(READING_TOKENS.night["tw-prose-links"]).toBe("#9db8c4")
  })
})

describe("reading theme item", () => {
  it("is listed as theme-reading, after theme-ds, and depends on theme", () => {
    expect(item).toBeDefined()
    expect(item.type).toBe("registry:theme")
    expect(item.registryDependencies).toEqual(["deanjstone/frontend/theme"])
    const names = registry.items.map((entry: { name: string }) => entry.name)
    expect(names.indexOf("theme-reading")).toBe(names.indexOf("theme-ds") + 1)
  })

  it("is what scripts/theme/build.mjs writes", () => {
    expect(applyReadingTheme(registry)).toEqual(registry)
  })

  it("r/theme-reading.json matches the registry item", () => {
    expect(builtItem.css).toEqual(item.css)
    expect(builtItem.registryDependencies).toEqual(item.registryDependencies)
  })

  it("scopes every selector to [data-reading-theme], so a page without it is unchanged", () => {
    const selectors = Object.keys(item.css)
    expect(selectors).toHaveLength(4)
    for (const selector of selectors) {
      expect(selector).toMatch(/^\[data-reading-theme="(light|sepia|dark|night)"\]/)
    }
    expect(item.cssVars).toBeUndefined()
    expect(Object.keys(item.css)).not.toContain(":root")
    expect(Object.keys(item.css)).not.toContain(".dark")
    expect(Object.keys(item.css)).toEqual(Object.keys(readingThemeCss()))
  })

  it("gives every reading rule three attribute parts so it outranks a dark app theme in either import order", () => {
    for (const [selector, body] of Object.entries(item.css as Record<string, Record<string, string>>)) {
      const theme = /^\[data-reading-theme="([^"]+)"\]/.exec(selector)?.[1]
      expect(theme, selector).toBeTruthy()
      expect(selector, selector).toBe(`[data-reading-theme="${theme}"]`.repeat(3))
      expect(body["--background"]).toBe(READING_TOKENS[theme!].background)
    }
  })

  it("wins over a dark app theme when set on the root, in tokens.css and in registry.json", () => {
    for (const rules of [themeCssRules, registryRules]) {
      const resolved = resolve([...rules, ...readingRules], { "data-theme": "ocean", "data-reading-theme": "sepia" }, ["dark"])
      expect(resolved["--background"]).toBe(READING_TOKENS.sepia.background)
      expect(resolved["--foreground"]).toBe(READING_TOKENS.sepia.foreground)
      expect(resolved["--primary"]).toBe(READING_TOKENS.sepia.primary)
    }
  })

  it("leaves an app without the attribute on its own theme", () => {
    const resolved = resolve([...themeCssRules, ...readingRules], { "data-theme": "ocean" }, ["dark"])
    const ocean = JSON.parse(read("../theme/themes.json")).themes.ocean.dark
    expect(resolved["--background"]).toBe(ocean.background)
    expect(resolved["--primary"]).toBe(ocean.primary)
  })

  it("ships the reading and prose variables in the item, ready for the myargus reader and typography plugin", () => {
    const sepia = item.css['[data-reading-theme="sepia"][data-reading-theme="sepia"][data-reading-theme="sepia"]']
    expect(sepia["--reading-bg"]).toBe("#f6efdd")
    expect(sepia["--reading-highlight-bg"]).toBe("#f6d57a")
    expect(sepia["--tw-prose-pre-bg"]).toBe("#efe4c8")
    expect(sepia["--tw-prose-links"]).toBe("#9a3412")
  })

  it("leaves the theme and theme-ds items with no trace of the reading theme", () => {
    expect(JSON.stringify(themeItem)).not.toContain("theme-reading")
    expect(JSON.stringify(themeItem)).not.toContain("reading-bg")
    expect(JSON.stringify(dsItem)).not.toContain("theme-reading")
    expect(JSON.stringify(dsItem)).not.toContain("reading-bg")
  })

  it("uses the same palettes as the reader's article colours", () => {
    expect(READING_TOKENS.light.background).toBe("#ffffff")
    expect(READING_TOKENS.sepia.foreground).toBe("#433422")
    expect(READING_TOKENS.dark.foreground).toBe("#ece7df")
    expect(READING_TOKENS.night.foreground).toBe("#cfcfcf")
    expect(hexToRgb(READING_TOKENS.dark.card).length).toBe(3)
  })
})
