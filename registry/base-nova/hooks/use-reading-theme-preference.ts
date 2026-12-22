import * as React from "react"

import {
  DEFAULT_READING_THEME,
  applyReadingTheme,
  readReadingTheme,
  setReadingTheme as storeReadingTheme,
  type ReadingTheme,
} from "@/lib/reading-theme-preference"

type Options = {
  /** Parent domain the cookie is shared across: pass COOKIE_DOMAIN from the links registry. Host-only when omitted. */
  cookieDomain?: string
}

// The visitor's reading theme as React state. The stored choice is read after mount, so the
// first render matches the server's; `readingThemeInitScript()` in <head> has already applied it.
export function useReadingThemePreference({ cookieDomain }: Options = {}) {
  const [theme, setStored] = React.useState<ReadingTheme | null>(DEFAULT_READING_THEME)

  React.useEffect(() => {
    const stored = readReadingTheme()
    setStored(stored)
    applyReadingTheme(stored)
  }, [])

  const setTheme = React.useCallback(
    (next: ReadingTheme | null) => {
      setStored(next)
      storeReadingTheme(next, { cookieDomain })
    },
    [cookieDomain],
  )

  return { theme, setTheme }
}
