// @vitest-environment node

import { existsSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

// The filter row is one registry item (frontend#317): a block. Listing it in registry.json is
// the flag that publishes it; an unlisted item is not shipped.

type Item = { name: string; type: string; registryDependencies?: string[]; dependencies?: string[]; files: { path: string }[] }

const root = fileURLToPath(new URL("..", import.meta.url))
const registry: { items: Item[] } = JSON.parse(readFileSync(`${root}registry.json`, "utf8"))
const find = (name: string) => registry.items.find((entry) => entry.name === name)!

describe("filter row registry entry", () => {
  it("lists filter-row as a block with a source file that exists", () => {
    const item = find("filter-row")
    expect(item.type).toBe("registry:block")
    for (const file of item.files) expect(existsSync(`${root}${file.path}`)).toBe(true)
  })

  it("makes the block pull in the button and input it renders", () => {
    const block = find("filter-row")
    for (const name of ["button", "input"]) {
      expect(block.registryDependencies).toContain(`deanjstone/frontend/${name}`)
    }
  })

  it("brings in no dependency beyond the registry's own: no motion, no icon set past lucide, no store", () => {
    const declared = find("filter-row").dependencies ?? []
    expect(declared.filter((dependency) => /nuqs|motion|react-dnd|zustand|react-icons|@tabler/.test(dependency))).toEqual([])
  })
})