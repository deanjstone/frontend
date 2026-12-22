// @vitest-environment node

import { existsSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

// The app tile grid is one registry item (frontend#318): a block. Listing it in registry.json is
// the flag that publishes it; an unlisted item is not shipped.

type Item = { name: string; type: string; registryDependencies?: string[]; dependencies?: string[]; files: { path: string }[] }

const root = fileURLToPath(new URL("..", import.meta.url))
const registry: { items: Item[] } = JSON.parse(readFileSync(`${root}registry.json`, "utf8"))
const find = (name: string) => registry.items.find((entry) => entry.name === name)!

describe("app tile grid registry entry", () => {
  it("lists app-tile-grid as a block with a source file that exists", () => {
    const item = find("app-tile-grid")
    expect(item.type).toBe("registry:block")
    for (const file of item.files) expect(existsSync(`${root}${file.path}`)).toBe(true)
  })

  it("makes the block pull in nav-link, which draws its links", () => {
    expect(find("app-tile-grid").registryDependencies).toContain("deanjstone/frontend/nav-link")
  })

  it("declares lucide and cn, and no dependency beyond the registry's own", () => {
    const declared = find("app-tile-grid").dependencies ?? []
    expect(declared).toContain("lucide-react")
    expect(declared).toContain("cn@^0.5.0")
    expect(declared.filter((dependency) => /nuqs|motion|react-dnd|zustand|react-icons|@tabler|@base-ui/.test(dependency))).toEqual([])
  })
})
