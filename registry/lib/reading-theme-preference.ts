// The visitor's reading theme: Light, Sepia, Dark or Night, applied to <html> as
// data-reading-theme="<name>". It is a separate choice from the app theme, stored per
// device under its own cookie, with localStorage as the fallback, and shared the same way
// as the theme and font choices. With no stored choice no attribute is set, so an app that
// never opts in is exactly the page it was. The colours are the `theme-reading` item.

import {
  readStoredValue,
  writeStoredValue,
  type PreferenceEnvironment,
  type WriteOptions,
} from "@/lib/theme-preference"

export const READING_THEMES = ["light", "sepia", "dark", "night"] as const

export type ReadingTheme = (typeof READING_THEMES)[number]

export const DEFAULT_READING_THEME = null
export const READING_THEME_COOKIE_NAME = "ds-reading-theme"

const isReadingTheme = (value: string): value is ReadingTheme =>
  (READING_THEMES as readonly string[]).includes(value)

export const parseReadingTheme = (raw: string | null | undefined): ReadingTheme | null =>
  raw && isReadingTheme(raw) ? raw : null

export const readReadingTheme = (environment: PreferenceEnvironment = {}) =>
  parseReadingTheme(readStoredValue(READING_THEME_COOKIE_NAME, environment))

export const writeReadingTheme = (theme: ReadingTheme, options: WriteOptions = {}) =>
  writeStoredValue(READING_THEME_COOKIE_NAME, theme, options)

export type ApplyReadingThemeOptions = {
  /** Defaults to `document.documentElement`. */
  root?: HTMLElement
}

export function applyReadingTheme(
  theme: ReadingTheme | null,
  { root = document.documentElement }: ApplyReadingThemeOptions = {},
) {
  if (theme === null) root.removeAttribute("data-reading-theme")
  else root.setAttribute("data-reading-theme", theme)
}

export function setReadingTheme(
  theme: ReadingTheme | null,
  { root, ...options }: WriteOptions & ApplyReadingThemeOptions = {},
) {
  writeStoredValue(READING_THEME_COOKIE_NAME, theme ?? "", options)
  applyReadingTheme(theme, { root })
}

/**
 * Inline script for <head>, run before first paint so the page never flashes another
 * reading theme. Plain ES5 because the oldest consumers cannot parse more. Hosts under a
 * strict CSP serve it as a same-origin file instead of inlining it.
 */
export const readingThemeInitScript = () =>
  `(function(){var d=document,r=d.documentElement,n=${JSON.stringify(READING_THEME_COOKIE_NAME)},` +
  `themes=${JSON.stringify(READING_THEMES)},raw=null;` +
  `try{var m=d.cookie.match(new RegExp("(?:^|; )"+n+"=([^;]*)"));if(m)raw=decodeURIComponent(m[1])}catch(e){raw=null}` +
  `if(raw===null){try{raw=localStorage.getItem(n)}catch(e){raw=null}}` +
  `if(raw&&themes.indexOf(raw)>-1){r.setAttribute("data-reading-theme",raw)}` +
  `})();`
