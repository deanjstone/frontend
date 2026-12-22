import * as React from "react"
import { createRoot } from "react-dom/client"
import {
  ActivityIcon,
  AppWindowIcon,
  BookOpenIcon,
  BrainIcon,
  BriefcaseIcon,
  FileTextIcon,
  HomeIcon,
  LayoutDashboardIcon,
  MailIcon,
  PackageIcon,
  WalletIcon,
} from "lucide-react"

import "./index.css"
import { AppTileGrid, type AppTile } from "@/components/app-tile-grid"
import { switcherApps } from "@/lib/links"

// ?theme=dark switches the page to the dark theme. The screenshots script loads it once per theme.
const params = new URLSearchParams(window.location.search)
document.documentElement.classList.toggle("dark", params.get("theme") === "dark")

const ICONS: Record<string, React.ReactNode> = {
  shell: <HomeIcon />,
  reader: <BookOpenIcon />,
  knowledge: <BrainIcon />,
  briefings: <FileTextIcon />,
  jobs: <BriefcaseIcon />,
  budget: <WalletIcon />,
  stockade: <PackageIcon />,
  ops: <LayoutDashboardIcon />,
  mail: <MailIcon />,
  watchtower: <ActivityIcon />,
}

// Long enough to clamp to two lines on a phone at two columns.
const LONG_DESCRIPTION =
  "Issues, PRs, waves and the notice board, with a much longer description that must clamp to two lines on a phone so the tiles in a row stay the same height."

const toTile = (app: ReturnType<typeof switcherApps>[number]): AppTile => {
  const tile: AppTile = { ...app, icon: ICONS[app.id] ?? <AppWindowIcon /> }
  return app.id === "ops" ? { ...tile, description: LONG_DESCRIPTION } : tile
}

// The list comes straight from the links registry; only the icons and one long demo description are added.
const APPS: AppTile[] = switcherApps("shell").map(toTile)

function Demo() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold">Apps</h1>
        <p className="text-sm text-muted-foreground">Open any app. Each tile is one link; another origin opens as a normal link.</p>
      </div>
      <AppTileGrid aria-label="Apps" apps={APPS} />
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<Demo />)
