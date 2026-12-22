// @vitest-environment node

import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8")
const registry = JSON.parse(read("../registry.json"))
const item = registry.items.find((entry: { name: string }) => entry.name === "reading-card")

describe("reading-card registry item", () => {
  it("is a ui item pulling in the reading theme and cn", () => {
    expect(item).toMatchObject({
      type: "registry:ui",
      dependencies: ["cn@^0.5.0"],
      registryDependencies: ["deanjstone/frontend/theme"],
      files: [{ path: "registry/base-nova/ui/reading-card.tsx", type: "registry:ui" }],
    })
  })

  it("ships in r/ with the component source", () => {
    const built = JSON.parse(read("../r/reading-card.json"))
    expect(built.name).toBe("reading-card")
    expect(built.files[0].path).toBe("registry/base-nova/ui/reading-card.tsx")
    expect(built.files[0].content).toContain("data-slot=\"reading-card\"")
  })
})
