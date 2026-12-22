// @vitest-environment node

import { existsSync, readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

// swipe-actions is listed in registry.json (frontend#316): the flag that publishes it. The source
// file it points at must exist, and what it imports must be declared, or a consumer's install breaks.
// card-list declares it as a registry dependency, which test/registry-dependencies.test.ts checks.

const root = fileURLToPath(new URL("..", import.meta.url))
const registry = JSON.parse(readFileSync(`${root}registry.json`, "utf8"))
const item = registry.items.find((entry: { name: string }) => entry.name === "swipe-actions")
const cardList = registry.items.find((entry: { name: string }) => entry.name === "card-list")

describe("swipe-actions registry entry", () => {
  it("is listed as a block", () => {
    expect(item?.type).toBe("registry:block")
  })

  it("points at a source file that exists", () => {
    for (const file of item.files) expect(existsSync(`${root}${file.path}`)).toBe(true)
  })

  it("declares every package its source imports", () => {
    const source = readFileSync(`${root}${item.files[0].path}`, "utf8")
    const imported = [...source.matchAll(/from "([^"./@][^"]*|@[^"/]+\/[^"]+)"/g)].map((match) => match[1])
    const declared = (item.dependencies as string[]).map((dependency) => dependency.replace(/@[^@/]+$/, "").replace(/^(@[^/]+\/[^/@]+).*$/, "$1"))
    for (const name of imported.filter((entry) => entry !== "react")) {
      expect(declared.some((dependency) => name === dependency || name.startsWith(`${dependency}/`))).toBe(true)
    }
  })

  it("is a registry dependency of card-list, which imports it", () => {
    expect(cardList?.registryDependencies).toContain("deanjstone/frontend/swipe-actions")
    const source = readFileSync(`${root}registry/base-nova/blocks/card-list.tsx`, "utf8")
    expect(source).toContain("@/components/swipe-actions")
  })
})