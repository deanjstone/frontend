import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

import {
  DEFAULT_READING_THEME,
  READING_THEMES,
  READING_THEME_COOKIE_NAME,
  applyReadingTheme,
  parseReadingTheme,
  readReadingTheme,
  readingThemeInitScript,
  setReadingTheme,
  writeReadingTheme,
} from "../registry/lib/reading-theme-preference"

const fakeJar = (initial = "") => {
  const writes: string[] = []
  return {
    writes,
    get cookie() {
      return initial
    },
    set cookie(value: string) {
      writes.push(value)
      initial = value.split(";")[0]
    },
  }
}

const fakeStorage = (initial: Record<string, string> = {}) => {
  const data = { ...initial }
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value
    },
  }
}

describe("reading theme choices", () => {
  it("offers Light, Sepia, Dark and Night, and defaults to no attribute", () => {
    expect(READING_THEMES).toEqual(["light", "sepia", "dark", "night"])
    expect(DEFAULT_READING_THEME).toBeNull()
  })

  it("stores the choice under its own name, apart from the theme and font cookies", () => {
    expect(READING_THEME_COOKIE_NAME).toBe("ds-reading-theme")
    expect(READING_THEME_COOKIE_NAME).not.toBe("ds-theme")
    expect(READING_THEME_COOKIE_NAME).not.toBe("ds-font")
  })

  it.each([
    [undefined, null],
    [null, null],
    ["", null],
    ["garbage", null],
    ["Light", null],
    ["light", "light"],
    ["sepia", "sepia"],
    ["dark", "dark"],
    ["night", "night"],
  ])("parses %j as %s", (raw, theme) => {
    expect(parseReadingTheme(raw)).toBe(theme)
  })
})

describe("applyReadingTheme", () => {
  it("sets data-reading-theme for a reading theme", () => {
    const root = document.createElement("html")
    applyReadingTheme("sepia", { root })
    expect(root.getAttribute("data-reading-theme")).toBe("sepia")
  })

  it("leaves no attribute for no choice, so the app theme is untouched", () => {
    const root = document.createElement("html")
    applyReadingTheme("night", { root })
    applyReadingTheme(null, { root })
    expect(root.hasAttribute("data-reading-theme")).toBe(false)
  })
})

describe("writeReadingTheme / readReadingTheme", () => {
  it("writes a cookie on the configured domain and mirrors it to localStorage", () => {
    const cookies = fakeJar()
    const storage = fakeStorage()
    writeReadingTheme("sepia", { cookies, storage, cookieDomain: ".myargus.cc", secure: true })
    const [name, ...attributes] = cookies.writes[0].split("; ")
    expect(name).toBe(`${READING_THEME_COOKIE_NAME}=sepia`)
    expect(attributes).toEqual(expect.arrayContaining(["Domain=.myargus.cc", "Path=/", "SameSite=Lax", "Secure"]))
    expect(storage.data[READING_THEME_COOKIE_NAME]).toBe("sepia")
  })

  it("reads the cookie first, then localStorage, then no choice", () => {
    expect(readReadingTheme({ cookies: fakeJar(`${READING_THEME_COOKIE_NAME}=night`), storage: fakeStorage() })).toBe("night")
    expect(readReadingTheme({ cookies: fakeJar(""), storage: fakeStorage({ [READING_THEME_COOKIE_NAME]: "dark" }) })).toBe("dark")
    expect(readReadingTheme({ cookies: fakeJar(""), storage: fakeStorage() })).toBeNull()
    expect(readReadingTheme({ cookies: fakeJar(`${READING_THEME_COOKIE_NAME}=noir`), storage: null })).toBeNull()
  })

  it("does not read or write the app theme cookie", () => {
    const cookies = fakeJar("ds-theme=grove.dark")
    expect(readReadingTheme({ cookies, storage: fakeStorage({ "ds-theme": "grove.dark" }) })).toBeNull()
    const storage = fakeStorage()
    writeReadingTheme("light", { cookies: fakeJar(), storage })
    expect(Object.keys(storage.data)).toEqual([READING_THEME_COOKIE_NAME])
  })

  it("keeps the cookie when localStorage throws", () => {
    const cookies = fakeJar()
    const blocked = {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {
        throw new Error("blocked")
      },
    }
    expect(() => writeReadingTheme("light", { cookies, storage: blocked })).not.toThrow()
    expect(cookies.writes).toHaveLength(1)
    expect(readReadingTheme({ cookies: fakeJar(`${READING_THEME_COOKIE_NAME}=light`), storage: blocked })).toBe("light")
    expect(readReadingTheme({ cookies: fakeJar(""), storage: blocked })).toBeNull()
  })

  it("sets the choice and applies it in one call", () => {
    const root = document.createElement("html")
    const storage = fakeStorage()
    setReadingTheme("night", { root, cookies: fakeJar(), storage })
    expect(root.getAttribute("data-reading-theme")).toBe("night")
    expect(storage.data[READING_THEME_COOKIE_NAME]).toBe("night")
  })

  it("clears the attribute and the stored choice for null", () => {
    const root = document.createElement("html")
    const storage = fakeStorage({ [READING_THEME_COOKIE_NAME]: "night" })
    setReadingTheme("night", { root, cookies: fakeJar(), storage })
    setReadingTheme(null, { root, cookies: fakeJar(), storage })
    expect(root.hasAttribute("data-reading-theme")).toBe(false)
    expect(storage.data[READING_THEME_COOKIE_NAME]).toBe("")
  })
})

describe("readingThemeInitScript", () => {
  const run = (cookie: string, stored: Record<string, string> = {}) => {
    const root = document.createElement("html")
    new Function("document", "localStorage", readingThemeInitScript())(
      { cookie, documentElement: root },
      { getItem: (key: string) => stored[key] ?? null },
    )
    return root
  }

  it("applies a stored reading theme before first paint", () => {
    expect(run(`${READING_THEME_COOKIE_NAME}=sepia`).getAttribute("data-reading-theme")).toBe("sepia")
    expect(run("", { [READING_THEME_COOKIE_NAME]: "night" }).getAttribute("data-reading-theme")).toBe("night")
  })

  it("adds nothing for no stored value, an empty value or garbage", () => {
    expect(run("").hasAttribute("data-reading-theme")).toBe(false)
    expect(run(`${READING_THEME_COOKIE_NAME}=`).hasAttribute("data-reading-theme")).toBe(false)
    expect(run(`${READING_THEME_COOKIE_NAME}=%E0%A4%A`).hasAttribute("data-reading-theme")).toBe(false)
  })

  it("is plain ES5 so the oldest consumers can run it", () => {
    expect(readingThemeInitScript()).not.toMatch(/=>|\bconst\b|\blet\b|`/)
  })
})

describe("reading-theme-preference registry item", () => {
  const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8")
  const registry = JSON.parse(read("../registry.json"))
  const item = registry.items.find((entry: { name: string }) => entry.name === "reading-theme-preference")
  const hook = registry.items.find((entry: { name: string }) => entry.name === "use-reading-theme-preference")

  it("is registered as a lib depending on theme-preference and shipped in r/", () => {
    expect(item).toMatchObject({
      type: "registry:lib",
      registryDependencies: ["deanjstone/frontend/theme-preference"],
      files: [{ path: "registry/lib/reading-theme-preference.ts", type: "registry:lib" }],
    })
    expect(JSON.parse(read("../r/reading-theme-preference.json")).name).toBe("reading-theme-preference")
  })

  it("has a matching hook item", () => {
    expect(hook).toMatchObject({
      type: "registry:hook",
      registryDependencies: ["deanjstone/frontend/reading-theme-preference"],
      files: [{ path: "registry/base-nova/hooks/use-reading-theme-preference.ts", type: "registry:hook" }],
    })
    expect(JSON.parse(read("../r/use-reading-theme-preference.json")).name).toBe("use-reading-theme-preference")
  })
})
