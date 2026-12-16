"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useCapture } from "@/components/capture/capture-provider";
import { OPEN_SEARCH_EVENT } from "@/components/search/search-palette";
import { cn } from "@/lib/utils";
import type { SectionView } from "@/lib/features";
import { isActive, toNavItem, type NavItem } from "./nav-items";

function Item({ item: { href, label, icon: Icon, match }, pathname, inboxCount }: { item: NavItem; pathname: string; inboxCount: number }) {
  const active = isActive(pathname, href, match);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      data-tour={`nav:${href}`}
      className={cn(
        "press flex min-h-9 items-center gap-3 rounded-full px-3 text-sm font-medium text-muted hover:bg-fill hover:text-foreground",
        active && "key-primary text-accent-foreground hover:bg-transparent hover:text-accent-foreground",
      )}
    >
      <Icon className="size-4" strokeWidth={1.5} aria-hidden />
      <span className="flex-1">{label}</span>
      {href === "/bandeja" && inboxCount > 0 && <span className="rounded-full bg-accent px-1.5 font-mono text-xs text-accent-foreground ring-1 ring-white/40">{inboxCount}</span>}
    </Link>
  );
}

/** Barra lateral de escritorio. Las secciones llegan ya calculadas para esta cuenta (`sidebarFor`); `secondary` solo en la barra simple. */
export function Sidebar({ inboxCount, primary, secondary }: { inboxCount: number; primary: SectionView[]; secondary: SectionView[] }) {
  const pathname = usePathname();
  const capture = useCapture();
  return (
    <aside className="glass sticky top-3 m-3 hidden h-[calc(100dvh-1.5rem)] w-60 shrink-0 flex-col gap-3 overflow-y-auto rounded-[24px] p-3 text-nav-foreground md:flex">
      <div className="flex items-center gap-2 px-2 py-1">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagen estática de la marca */}
        <img src="/brand/buru-128.webp" alt="" width={36} height={36} className="size-9" />
        <span className="font-display text-2xl lowercase text-foreground">biburu</span>
      </div>
      <button type="button" onClick={capture.open} className="key-primary flex min-h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium active:translate-y-px">
        <Plus className="size-4" aria-hidden /> Captura rápida
      </button>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}
        className="flex min-h-10 items-center gap-2 rounded-full border border-[var(--glass-line)] bg-[var(--fill)] px-3 text-sm text-muted hover:text-foreground"
      >
        <Search className="size-4" aria-hidden />
        <span className="flex-1 text-left">Buscar…</span>
        <kbd className="rounded-md border border-border px-1.5 font-mono text-xs">Ctrl K</kbd>
      </button>
      <nav className="flex flex-col gap-0.5" aria-label="Secciones">
        {primary.map((s) => <Item key={s.key} item={toNavItem(s)} pathname={pathname} inboxCount={inboxCount} />)}
        {secondary.length > 0 && <>
          <p className="mt-3 px-3 pb-1 text-xs font-medium text-muted">Más</p>
          {secondary.map((s) => <Item key={s.key} item={toNavItem(s)} pathname={pathname} inboxCount={inboxCount} />)}
        </>}
      </nav>
    </aside>
  );
}
