"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useCapture } from "@/components/capture/capture-provider";
import { OPEN_SEARCH_EVENT } from "@/components/search/search-palette";
import { cn } from "@/lib/utils";
import { isActive, sidebarItems } from "./nav-items";

export function Sidebar({ inboxCount }: { inboxCount: number }) {
  const pathname = usePathname();
  const capture = useCapture();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-3 overflow-y-auto border-r border-border bg-nav p-3 text-nav-foreground md:flex">
      <div className="flex items-center gap-2 px-2 py-1">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático */}
        <img src="/brand/mascot.svg" alt="" width={32} height={32} className="size-8 grayscale" />
        <span className="font-display text-2xl text-foreground">BiBuru</span>
      </div>
      <button type="button" onClick={capture.open} className="flex min-h-10 items-center justify-center gap-2 rounded-md border border-[color-mix(in_oklab,var(--color-accent)_78%,var(--color-ink))] bg-accent px-4 text-sm font-medium text-accent-foreground shadow-[inset_0_1px_0_color-mix(in_oklab,var(--color-sheet)_35%,transparent)] hover:bg-[color-mix(in_oklab,var(--color-accent)_92%,var(--color-ink))] active:translate-y-px">
        <Plus className="size-4" aria-hidden /> Captura rápida
      </button>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}
        className="flex min-h-10 items-center gap-2 rounded-md border border-[var(--color-field)] bg-surface px-3 text-sm text-muted hover:text-foreground"
      >
        <Search className="size-4" aria-hidden />
        <span className="flex-1 text-left">Buscar…</span>
        <kbd className="rounded-sm border border-border px-1.5 font-mono text-xs">Ctrl K</kbd>
      </button>
      <nav className="flex flex-col gap-0.5" aria-label="Secciones">
        {sidebarItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className={cn(
              "flex min-h-9 items-center gap-3 rounded-md px-3 text-sm font-medium text-muted hover:bg-fill hover:text-foreground",
              isActive(pathname, href) && "bg-surface text-foreground shadow-[inset_3px_0_0_var(--color-accent),var(--key-edge)] hover:bg-surface",
            )}
          >
            <Icon className="size-4" strokeWidth={1.5} aria-hidden />
            <span className="flex-1">{label}</span>
            {href === "/bandeja" && inboxCount > 0 && <span className="rounded-sm bg-accent px-1.5 font-mono text-xs text-accent-foreground">{inboxCount}</span>}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
