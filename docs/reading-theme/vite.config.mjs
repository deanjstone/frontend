import { fileURLToPath } from "node:url"
import { mkdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { readingThemeCss } from "../../scripts/theme/reading-theme.mjs"

// Builds the reading-theme demo. docs/reading-theme/screenshots.mjs builds it and serves the
// output for the length of the run; nothing here runs a dev server. The reading theme is
// written out from the same object that fills the theme-reading registry item, so the demo
// draws what a consumer gets.
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, "../..")
const registry = path.join(repo, "registry")
const out = process.env.READING_THEME_OUT ?? path.join(repo, "node_modules/.cache/reading-theme-demo/dist")
const generated = path.join(path.dirname(out), "generated")

const toCss = (rules, indent = "") =>
  Object.entries(rules)
    .map(([selector, body]) => {
      const inner = Object.entries(body)
        .map(([property, value]) => `${indent}  ${property}: ${value};`)
        .join("\n")
      return `${indent}${selector} {\n${inner}\n${indent}}`
    })
    .join("\n")

mkdirSync(generated, { recursive: true })
const readingCss = path.join(generated, "theme-reading.css")
writeFileSync(readingCss, `${toCss(readingThemeCss())}\n`)

const fillPaths = {
  name: "reading-theme-demo-paths",
  enforce: "pre",
  transform: (code, id) =>
    id.endsWith("index.css")
      ? code
          .replaceAll("__REGISTRY__", registry)
          .replaceAll("__THEME__", path.join(repo, "theme/tokens.css"))
          .replaceAll("__READING_THEME__", readingCss)
      : null,
}

export default defineConfig({
  root: here,
  base: "/",
  plugins: [fillPaths, react(), tailwindcss()],
  resolve: {
    alias: [
      { find: "@/lib", replacement: path.join(registry, "lib") },
      { find: "@/hooks", replacement: path.join(registry, "base-nova/hooks") },
      { find: "@/components/ui", replacement: path.join(registry, "base-nova/ui") },
      { find: "@/components", replacement: path.join(registry, "base-nova/blocks") },
    ],
  },
  server: { fs: { strict: false } },
  build: { outDir: out, emptyOutDir: true },
  logLevel: "warn",
})
