// The opt-in reading theme: the myargus reader's four article colours (Light, Sepia, Dark,
// Night), widened to a whole-app palette and selected by one attribute on the root:
//
//   <html data-reading-theme="sepia">
//
// Every selector is scoped to [data-reading-theme="<name>"], so a page that never sets the
// attribute is unchanged. The values are the reader's article colours, mapped onto the full
// shadcn token set so the top bar, tab bar, cards and the sheets and dialogs a portal renders
// outside the app root all follow. `primary-text`, `input` and `ring` are lifted where needed
// to keep WCAG AA (4.5:1 text, 3:1 control edges and focus rings).
//
//   node scripts/theme/build.mjs     (writes it into the `theme-reading` item of registry.json)

import { liftContrast } from "./extract-t3.mjs"

export const READING_THEMES = ["light", "sepia", "dark", "night"]
export const READING_ATTRIBUTE = "data-reading-theme"

const CHART_LIGHT = {
  "chart-2": "#009966",
  "chart-3": "#bb4d00",
  "chart-4": "#4f39f6",
  "chart-5": "#155dfc",
}
const CHART_DARK = {
  "chart-2": "#00d492",
  "chart-3": "#fbbf24",
  "chart-4": "#a5b4fc",
  "chart-5": "#60a5fa",
}

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

// The four reading palettes. `bg`, `fg`, `border` and the highlight colours are the reader's
// own values from its article stylesheet; the rest of the app's surfaces are derived from the
// same ground so the page reads as one sheet.
const BASE = {
  light: {
    scheme: "light",
    alpha: 0.78,
    background: "#ffffff",
    card: "#ffffff",
    popover: "#ffffff",
    foreground: "#1a1815",
    "muted-foreground": "#6b6660",
    muted: "#f4f1ed",
    secondary: "#f4f1ed",
    accent: "#ece6dc",
    border: "#e7e2da",
    primary: "#0a6f75",
    "primary-foreground": "#ffffff",
    destructive: "#c10007",
    "destructive-foreground": "#ffffff",
    input: "#8a8176",
    ring: "#0a6f75",
    success: "#137333",
    warning: "#8a5300",
    unreachable: "#b04400",
    critical: "#c10007",
    statusForeground: "#ffffff",
    reading: {
      "--reading-bg": "#ffffff",
      "--reading-fg": "#1a1815",
      "--reading-border": "#e7e2da",
      "--reading-highlight-bg": "#fef08a",
      "--reading-highlight-fg": "#1a1815",
      "--reading-highlight-border": "#ca8a04",
    },
    prose: {
      "--tw-prose-body": "#1a1815",
      "--tw-prose-headings": "#1a1815",
      "--tw-prose-lead": "#6b6660",
      "--tw-prose-links": "#0a6f75",
      "--tw-prose-bold": "#1a1815",
      "--tw-prose-counters": "#6b6660",
      "--tw-prose-bullets": "#6b6660",
      "--tw-prose-hr": "#e7e2da",
      "--tw-prose-quotes": "#1a1815",
      "--tw-prose-quote-borders": "#e7e2da",
      "--tw-prose-captions": "#6b6660",
      "--tw-prose-kbd": "#1a1815",
      "--tw-prose-code": "#1a1815",
      "--tw-prose-pre-code": "#1a1815",
      "--tw-prose-pre-bg": "#f4f1ed",
      "--tw-prose-th-borders": "#e7e2da",
      "--tw-prose-td-borders": "#e7e2da",
    },
  },
  sepia: {
    scheme: "light",
    alpha: 0.78,
    background: "#f6efdd",
    card: "#fbf6e8",
    popover: "#fbf6e8",
    foreground: "#433422",
    "muted-foreground": "#6a5a44",
    muted: "#efe4c8",
    secondary: "#efe4c8",
    accent: "#e7d8b5",
    border: "#ddcfae",
    primary: "#9a3412",
    "primary-foreground": "#fffaf0",
    destructive: "#b91c1c",
    "destructive-foreground": "#fffaf0",
    input: "#8a7a60",
    ring: "#9a3412",
    success: "#137333",
    warning: "#8a5300",
    unreachable: "#a03d00",
    critical: "#b91c1c",
    statusForeground: "#fffaf0",
    reading: {
      "--reading-bg": "#f6efdd",
      "--reading-fg": "#433422",
      "--reading-border": "#ddcfae",
      "--reading-highlight-bg": "#f6d57a",
      "--reading-highlight-fg": "#2c2115",
      "--reading-highlight-border": "#b45309",
    },
    prose: {
      "--tw-prose-body": "#433422",
      "--tw-prose-headings": "#433422",
      "--tw-prose-lead": "#7a6a52",
      "--tw-prose-links": "#9a3412",
      "--tw-prose-bold": "#433422",
      "--tw-prose-counters": "#7a6a52",
      "--tw-prose-bullets": "#7a6a52",
      "--tw-prose-hr": "#ddcfae",
      "--tw-prose-quotes": "#433422",
      "--tw-prose-quote-borders": "#ddcfae",
      "--tw-prose-captions": "#7a6a52",
      "--tw-prose-kbd": "#433422",
      "--tw-prose-code": "#433422",
      "--tw-prose-pre-code": "#433422",
      "--tw-prose-pre-bg": "#efe4c8",
      "--tw-prose-th-borders": "#ddcfae",
      "--tw-prose-td-borders": "#ddcfae",
    },
  },
  dark: {
    scheme: "dark",
    alpha: 0.74,
    background: "#24211e",
    card: "#2a2622",
    popover: "#2a2622",
    foreground: "#ece7df",
    "muted-foreground": "#a89f92",
    muted: "#171412",
    secondary: "#322d28",
    accent: "#3a342e",
    border: "#453f37",
    primary: "#8fd0d6",
    "primary-foreground": "#1a1815",
    destructive: "#ff7073",
    "destructive-foreground": "#1a1815",
    input: "#6f6559",
    ring: "#8fd0d6",
    success: "#4ade80",
    warning: "#fbbf24",
    unreachable: "#fb923c",
    critical: "#ff7a7e",
    statusForeground: "#1a1815",
    reading: {
      "--reading-bg": "#24211e",
      "--reading-fg": "#ece7df",
      "--reading-border": "#453f37",
      "--reading-highlight-bg": "rgba(234, 179, 8, 0.3)",
      "--reading-highlight-fg": "#f8f4ed",
      "--reading-highlight-border": "#eab308",
    },
    prose: {
      "--tw-prose-body": "#ece7df",
      "--tw-prose-headings": "#ece7df",
      "--tw-prose-lead": "#a89f92",
      "--tw-prose-links": "#8fd0d6",
      "--tw-prose-bold": "#ece7df",
      "--tw-prose-counters": "#a89f92",
      "--tw-prose-bullets": "#a89f92",
      "--tw-prose-hr": "#453f37",
      "--tw-prose-quotes": "#ece7df",
      "--tw-prose-quote-borders": "#453f37",
      "--tw-prose-captions": "#a89f92",
      "--tw-prose-kbd": "#ece7df",
      "--tw-prose-code": "#ece7df",
      "--tw-prose-pre-code": "#ece7df",
      "--tw-prose-pre-bg": "#171412",
      "--tw-prose-th-borders": "#453f37",
      "--tw-prose-td-borders": "#453f37",
    },
  },
  night: {
    scheme: "dark",
    alpha: 0.74,
    background: "#000000",
    card: "#0c0c0c",
    popover: "#111111",
    foreground: "#cfcfcf",
    "muted-foreground": "#8a8a8a",
    muted: "#111111",
    secondary: "#1a1a1a",
    accent: "#222222",
    border: "#262626",
    primary: "#9db8c4",
    "primary-foreground": "#000000",
    destructive: "#ff6467",
    "destructive-foreground": "#000000",
    input: "#6b6b6b",
    ring: "#9db8c4",
    success: "#4ade80",
    warning: "#fbbf24",
    unreachable: "#fb923c",
    critical: "#ff7a7e",
    statusForeground: "#000000",
    reading: {
      "--reading-bg": "#000000",
      "--reading-fg": "#cfcfcf",
      "--reading-border": "#262626",
      "--reading-highlight-bg": "rgba(234, 179, 8, 0.28)",
      "--reading-highlight-fg": "#f0ece1",
      "--reading-highlight-border": "#ca8a04",
    },
    prose: {
      "--tw-prose-body": "#cfcfcf",
      "--tw-prose-headings": "#cfcfcf",
      "--tw-prose-lead": "#8a8a8a",
      "--tw-prose-links": "#9db8c4",
      "--tw-prose-bold": "#cfcfcf",
      "--tw-prose-counters": "#8a8a8a",
      "--tw-prose-bullets": "#8a8a8a",
      "--tw-prose-hr": "#262626",
      "--tw-prose-quotes": "#cfcfcf",
      "--tw-prose-quote-borders": "#262626",
      "--tw-prose-captions": "#8a8a8a",
      "--tw-prose-kbd": "#cfcfcf",
      "--tw-prose-code": "#cfcfcf",
      "--tw-prose-pre-code": "#cfcfcf",
      "--tw-prose-pre-bg": "#111111",
      "--tw-prose-th-borders": "#262626",
      "--tw-prose-td-borders": "#262626",
    },
  },
}

const THEME_BY_NAME = (name) => {
  const base = BASE[name]
  const against = [base.background, base.card, base.popover]
  const foreground = base.foreground
  const destructiveForeground = base["destructive-foreground"]
  const primaryText = liftContrast(base.primary, foreground, against, 4.5)
  const input = liftContrast(base.input, foreground, against, 3)
  const ring = liftContrast(base.ring, foreground, against, 3)
  const [r, g, b] = hexToRgb(base.card)
  const charts = base.scheme === "dark" ? CHART_DARK : CHART_LIGHT
  const status = Object.fromEntries(
    ["success", "warning", "unreachable", "critical"].flatMap((role) => [
      [role, base[role]],
      [`${role}-foreground`, base.statusForeground],
    ]),
  )
  return {
    "color-scheme": base.scheme,
    background: base.background,
    foreground: base.foreground,
    card: base.card,
    "card-foreground": foreground,
    popover: base.popover,
    "popover-foreground": foreground,
    primary: base.primary,
    "primary-foreground": base["primary-foreground"],
    "primary-text": primaryText,
    secondary: base.secondary,
    "secondary-foreground": foreground,
    muted: base.muted,
    "muted-foreground": base["muted-foreground"],
    accent: base.accent,
    "accent-foreground": foreground,
    destructive: base.destructive,
    "destructive-foreground": destructiveForeground,
    border: base.border,
    input,
    ring,
    "chart-1": base.primary,
    ...charts,
    sidebar: base.card,
    "sidebar-foreground": foreground,
    "sidebar-primary": base.primary,
    "sidebar-primary-foreground": base["primary-foreground"],
    "sidebar-accent": base.accent,
    "sidebar-accent-foreground": foreground,
    "sidebar-border": base.border,
    "sidebar-ring": ring,
    "glass-surface": `rgba(${r}, ${g}, ${b}, ${base.alpha})`,
    "glass-fallback": base.muted,
    ...status,
    ...bareNames(base.reading),
    ...bareNames(base.prose),
  }
}

const bareNames = (tokens) =>
  Object.fromEntries(Object.entries(tokens).map(([name, value]) => [name.replace(/^--/, ""), value]))

export const READING_TOKENS = Object.fromEntries(READING_THEMES.map((name) => [name, THEME_BY_NAME(name)]))

// Tripled so a reading theme outranks `[data-theme="x"].dark` (two parts) wherever the theme
// rule sits in the consumer's import order, and still matches on any element for a preview.
const selectorFor = (theme) =>
  `[${READING_ATTRIBUTE}="${theme}"]`.repeat(3)

export function readingThemeCss() {
  const css = {}
  for (const theme of READING_THEMES) {
    const tokens = READING_TOKENS[theme]
    css[selectorFor(theme)] = Object.fromEntries(
      Object.entries(tokens).map(([name, value]) => [name === "color-scheme" ? name : `--${name}`, value]),
    )
  }
  return css
}

export function applyReadingTheme(registry) {
  const next = structuredClone(registry)
  const item = {
    name: "theme-reading",
    type: "registry:theme",
    title: "Reading theme",
    description:
      "The reader's four reading themes (Light, Sepia, Dark, Night) for a whole app, chosen with data-reading-theme=\"light|sepia|dark|night\" on <html>. Every rule is scoped to that attribute, so a page that never sets it is unchanged; because it lives on the root, portalled sheets and dialogs follow too. Ships the full token set, WCAG AA, plus --reading-* highlight and --tw-prose-* typography variables.",
    registryDependencies: ["deanjstone/frontend/theme"],
    css: readingThemeCss(),
  }
  const existing = next.items.findIndex((entry) => entry.name === item.name)
  if (existing !== -1) next.items[existing] = item
  else {
    const ds = next.items.findIndex((entry) => entry.name === "theme-ds")
    const after = ds !== -1 ? ds : next.items.findIndex((entry) => entry.name === "theme")
    next.items.splice(after + 1, 0, item)
  }
  return next
}
