import * as React from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import { AppShell } from "@/components/app-shell"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ReadingCard } from "@/components/ui/reading-card"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

// The reading theme is applied by the <head> init script from the ds-reading-theme cookie (or
// localStorage). The screenshots script sets that cookie before loading the page, so this demo
// never sets the attribute itself and the check proves the no-flash path works.
const sections = [
  { id: "library", label: "Library", href: "#library", icon: <span aria-hidden="true">◧</span> },
  { id: "highlights", label: "Highlights", href: "#highlights", icon: <span aria-hidden="true">✎</span> },
  { id: "notes", label: "Notes", href: "#notes", icon: <span aria-hidden="true">✉</span> },
  { id: "search", label: "Search", href: "#search", icon: <span aria-hidden="true">⌕</span> },
]

function Demo() {
  return (
    <AppShell appName="Reader" sections={sections} activeSectionId="library">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4 pb-24 lg:pb-4">
        <h1 className="text-xl font-semibold">Reading theme</h1>

        <Card>
          <CardHeader>
            <CardTitle>A card in the reading palette</CardTitle>
            <CardDescription>The card, fields and controls follow the reading theme too.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>Saved</Badge>
              <Badge variant="secondary">8 min read</Badge>
            </div>
            <Input aria-label="Search saved articles" placeholder="Search saved articles" />
            <div className="flex flex-wrap gap-2">
              <Button>Highlight</Button>
              <Button variant="outline">Add note</Button>
              <Sheet>
                <SheetTrigger render={<Button variant="outline" />}>Open sheet</SheetTrigger>
                <SheetContent side="bottom">
                  <SheetHeader>
                    <SheetTitle>A portalled sheet</SheetTitle>
                    <SheetDescription>Rendered over the page and still in the reading palette.</SheetDescription>
                  </SheetHeader>
                </SheetContent>
              </Sheet>
              <Dialog>
                <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>A portalled dialog</DialogTitle>
                    <DialogDescription>Rendered over the page and still in the reading palette.</DialogDescription>
                  </DialogHeader>
                </DialogContent>
              </Dialog>
            </div>
          </CardContent>
        </Card>

        <ReadingCard>
          <h2 className="text-lg font-semibold">A reading card</h2>
          <p className="mt-2">
            The article sits on a reading card whose top padding matches its side padding. The first line
            lines up with the text below it, and the whole app follows the chosen reading theme.
          </p>
          <blockquote className="mt-3 border-l-2 border-border pl-3 text-muted-foreground">
            Light, Sepia, Dark and Night are one attribute on the app root.
          </blockquote>
          <p className="mt-3">
            A <a className="text-primary-text underline underline-offset-3" href="#link">link in the reading palette</a>, then
            some <code className="rounded bg-muted px-1 py-0.5 font-mono text-sm">inline code</code>.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm">check: pass 1a909ba</pre>
        </ReadingCard>
      </main>
    </AppShell>
  )
}

createRoot(document.getElementById("root")!).render(<Demo />)
