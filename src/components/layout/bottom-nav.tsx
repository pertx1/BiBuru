"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useCapture } from "@/components/capture/capture-provider";
import { cn } from "@/lib/utils";
import { splitTabs } from "@/lib/home/nav";
import type { SectionView } from "@/lib/features";
import { isActive, mobileTabItems, type NavItem } from "./nav-items";

function Tab({ item, active, dot, pending, setRef }: { item: NavItem; active: boolean; dot?: boolean; pending?: number; setRef: (el: HTMLAnchorElement | null) => void }) {
  return (
    <Link
      ref={setRef}
      href={item.href}
      aria-current={active ? "page" : undefined}
      aria-label={item.label}
      title={item.label}
      data-tour={`nav:${item.href}`}
      className={cn("press relative z-10 flex size-14 shrink-0 flex-col items-center justify-center rounded-full text-muted", active && "text-accent-foreground")}
    >
      <span className={cn("nav-icon relative", active && "-translate-y-0.5")}>
        <item.icon className="size-6" strokeWidth={active ? 2 : 1.6} aria-hidden />
        {dot && <span className="anim-pop absolute -right-1 -top-0.5 size-2.5 rounded-full bg-accent ring-2 ring-[var(--surface)]" aria-label="Hay capturas por revisar" />}
        {!!pending && <span className="anim-pop absolute -right-2.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground ring-2 ring-[var(--surface)]" aria-label={`${pending} capturas sin enviar`}>{pending}</span>}
      </span>
      {/* Punto bajo el icono activo (pantallas-a/048). */}
      <span className={cn("absolute bottom-2 size-1 rounded-full bg-current transition-opacity", active ? "opacity-90" : "opacity-0")} aria-hidden />
    </Link>
  );
}

/**
 * Barra inferior del móvil (pantallas-a/048 «solo iconos» + animaciones-a/027 «cápsula que se desliza»): cristal flotante
 * centrado, solo iconos (cada uno con su nombre accesible); la pestaña activa lleva una cápsula azul que viaja con muelle
 * hasta ella y, al cambiar, su nombre aparece un momento encima. Secciones elegidas en Ajustes → Navegación + «Más»;
 * el botón + central solo si se activa allí.
 */
export function BottomNav({ inboxCount, tabs, showCapture }: { inboxCount: number; tabs: SectionView[]; showCapture: boolean }) {
  const pathname = usePathname();
  const items = mobileTabItems(tabs);
  const { left: tabsLeft, right: tabsRight } = splitTabs(items);
  // El punto de «hay capturas» va en Bandeja si está en la barra; si no, en «Más».
  const dotOn = (href: string) => inboxCount > 0 && (href === "/bandeja" || (href === "/mas" && !tabs.some((t) => t.key === "bandeja")));
  const capture = useCapture();
  const activeIdx = items.findIndex((i) => isActive(pathname, i.href, i.match));
  const refs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [cap, setCap] = useState<{ x: number; animate: boolean } | null>(null);
  const [tip, setTip] = useState<{ label: string; x: number; n: number } | null>(null);
  const prevIdx = useRef(activeIdx);

  // La cápsula se coloca midiendo la pestaña activa (vale con y sin el botón +). La primera vez, sin animar.
  useLayoutEffect(() => {
    const el = activeIdx >= 0 ? refs.current[activeIdx] : null;
    const place = () => setCap((c) => (el ? { x: el.offsetLeft, animate: c !== null } : null));
    place();
    if (el && prevIdx.current !== activeIdx) setTip((t) => ({ label: el.getAttribute("aria-label") ?? "", x: el.offsetLeft + el.offsetWidth / 2, n: (t?.n ?? 0) + 1 }));
    prevIdx.current = activeIdx;
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [activeIdx, showCapture, items.length]);

  const tab = (i: NavItem, n: number, pending = 0) => (
    <Tab key={`${i.href}|${i.label}`} item={i} active={n === activeIdx} dot={dotOn(i.href)} pending={pending} setRef={(el) => { refs.current[n] = el; }} />
  );
  return (
    <nav
      aria-label="Navegación principal"
      className="glass fixed inset-x-0 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-full p-1.5 md:hidden"
    >
      {/* Cápsula azul que viaja a la pestaña activa (solo transform). */}
      <span aria-hidden className={cn("key-primary pointer-events-none absolute left-0 top-1.5 size-14 rounded-full", cap?.animate && "nav-capsule")}
        style={{ transform: `translateX(${cap?.x ?? 0}px)`, opacity: cap ? 1 : 0 }} />
      {tip && cap && (
        <span key={tip.n} aria-hidden className="nav-tip pointer-events-none absolute -top-9 rounded-full bg-[var(--tip-bg)] px-3 py-1 text-xs font-semibold text-[var(--tip-fg)] shadow-lg"
          style={{ left: tip.x }}>{tip.label}</span>
      )}
      {!showCapture && items.map((i, n) => tab(i, n, n === 0 ? capture.pending : 0))}
      {showCapture && tabsLeft.map((i, n) => tab(i, n))}
      {showCapture && <button
        type="button"
        onClick={capture.open}
        aria-label="Captura rápida"
        className="key-primary press relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full"
      >
        <Plus className="size-7" aria-hidden />
        {capture.pending > 0 && <span className="anim-pop absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground ring-2 ring-[var(--surface)]" aria-label={`${capture.pending} capturas sin enviar`}>{capture.pending}</span>}
      </button>}
      {showCapture && tabsRight.map((i, n) => tab(i, tabsLeft.length + n))}
    </nav>
  );
}
