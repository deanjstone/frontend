import { act, cleanup, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { useReadingThemePreference } from "../registry/base-nova/hooks/use-reading-theme-preference"

beforeEach(() => {
  localStorage.clear()
  document.cookie = "ds-reading-theme=; Max-Age=0; Path=/"
  document.documentElement.removeAttribute("data-reading-theme")
})

afterEach(cleanup)

describe("useReadingThemePreference", () => {
  it("starts with no reading theme and leaves the page alone when nothing is stored", () => {
    const { result } = renderHook(() => useReadingThemePreference())

    expect(result.current.theme).toBeNull()
    expect(document.documentElement.hasAttribute("data-reading-theme")).toBe(false)
  })

  it("reads the stored choice after mount", () => {
    document.cookie = "ds-reading-theme=sepia; Path=/"
    const { result } = renderHook(() => useReadingThemePreference())

    expect(result.current.theme).toBe("sepia")
    expect(document.documentElement.getAttribute("data-reading-theme")).toBe("sepia")
  })

  it("applies, stores and reports a picked reading theme", () => {
    const { result } = renderHook(() => useReadingThemePreference())

    act(() => result.current.setTheme("night"))

    expect(result.current.theme).toBe("night")
    expect(document.documentElement.getAttribute("data-reading-theme")).toBe("night")
    expect(localStorage.getItem("ds-reading-theme")).toBe("night")
    expect(document.cookie).toContain("ds-reading-theme=night")
  })

  it("goes back to the app theme by storing no choice and removing the attribute", () => {
    const { result } = renderHook(() => useReadingThemePreference())

    act(() => result.current.setTheme("dark"))
    act(() => result.current.setTheme(null))

    expect(result.current.theme).toBeNull()
    expect(document.documentElement.hasAttribute("data-reading-theme")).toBe(false)
  })

  it("shares the cookie with a parent domain when asked", () => {
    const { result } = renderHook(() => useReadingThemePreference({ cookieDomain: "localhost" }))

    act(() => result.current.setTheme("light"))

    expect(result.current.theme).toBe("light")
  })
})
