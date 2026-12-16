"use client";

import "./tour.css";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { saveTourStep } from "@/app/(app)/tour-actions";
import { Buru } from "@/components/brand/buru";
import { onStepPage, type TourStep } from "@/lib/tour/steps";

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 8;
const GUTTER = 16;

/** Primer elemento visible con alguno de los `data-tour` del paso (la barra lateral y la inferior existen a la vez). */
function findTarget(targets: string[]): HTMLElement | null {
  for (const t of targets) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(t)}"]`)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden") return el;
    }
  }
  return null;
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Recorrido guiado con Buru: oscurece la pantalla y deja un hueco alrededor del elemento real (`data-tour`), con un globo
 * «Siguiente / Saltar / Hecho». Va de una pantalla a otra (navega al `href` de cada paso) y guarda el paso por si recarga.
 * Accesible: diálogo modal, foco atrapado en el globo, Esc lo cierra (cuenta como «Saltar»), y sin animación con
 * reduced-motion. Lo monta el layout solo si la cuenta no es del dueño y no lo ha terminado.
 */
export function Tour({ steps, initial }: { steps: TourStep[]; initial: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const [idx, setIdx] = useState(initial);
  const [open, setOpen] = useState(true);
  const [rect, setRect] = useState<Rect | null>(null);
  const [ready, setReady] = useState(false);
  const target = useRef<HTMLElement | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const step = steps[idx];
  const last = idx === steps.length - 1;

  const measure = useCallback(() => {
    const el = target.current;
    if (!el || !el.isConnected) { setRect(null); return; }
    const r = el.getBoundingClientRect();
    setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
  }, []);

  // Ir a la pantalla del paso.
  useEffect(() => {
    if (!open || !step) return;
    if (!onStepPage(pathname, step.href)) router.push(step.href!);
  }, [open, step, pathname, router]);

  // Buscar el elemento (puede tardar en aparecer tras navegar) y centrarlo.
  useEffect(() => {
    if (!open || !step) return;
    target.current = null;
    if (!onStepPage(pathname, step.href)) return;
    let tries = 0, timer = 0;
    const look = () => {
      // Al principio solo el elemento principal (la página aún puede estar cargando); los de respaldo (pestaña, menú), después.
      const el = step.targets.length ? findTarget(tries < 12 ? step.targets.slice(0, 1) : step.targets) : null;
      if (el || tries++ > 25 || !step.targets.length) {
        target.current = el;
        if (el) el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
        timer = window.setTimeout(() => { measure(); setReady(true); }, el && !reduced() ? 320 : 0);
        return;
      }
      timer = window.setTimeout(look, 120);
    };
    timer = window.setTimeout(look, 60);
    return () => window.clearTimeout(timer);
  }, [open, step, pathname, measure]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [open, measure]);

  useLayoutEffect(() => { if (ready) primary.current?.focus(); }, [ready, idx]);

  const finish = useCallback(() => { setOpen(false); void saveTourStep({ done: true }); }, []);
  const next = () => {
    if (last) { finish(); return; }
    const n = idx + 1;
    setReady(false); setRect(null);
    setIdx(n);
    void saveTourStep({ step: n });
  };

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); finish(); return; }
    if (e.key !== "Tab" || !box.current) return;
    const f = [...box.current.querySelectorAll<HTMLElement>("button")];
    if (!f.length) return;
    const i = f.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  }

  if (!open || !step) return null;

  // Globo: debajo del hueco si cabe; si no, encima; sin hueco, centrado.
  const vw = typeof window !== "undefined" ? window.innerWidth : 390;
  const vh = typeof window !== "undefined" ? window.innerHeight : 844;
  const width = Math.min(360, vw - GUTTER * 2);
  let style: React.CSSProperties = { width, left: (vw - width) / 2, top: "50%", transform: "translateY(-50%)" };
  if (rect) {
    const left = Math.min(Math.max(rect.left + rect.width / 2 - width / 2, GUTTER), vw - width - GUTTER);
    const below = rect.top + rect.height + 12;
    const est = 230; // alto aproximado del globo
    style = below + est < vh ? { width, left, top: below }
      : rect.top - 12 - est > GUTTER ? { width, left, bottom: vh - rect.top + 12 }
      : { width, left, bottom: `calc(${GUTTER}px + env(safe-area-inset-bottom))` }; // el elemento ocupa casi toda la pantalla: abajo, encima del hueco
  }

  return (
    <div className="tour-root fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" onKeyDown={onKeyDown}>
      {/* Capa que tapa la app (no se puede tocar nada detrás) y el hueco iluminado. */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {rect && ready
        ? <div className="tour-hole pointer-events-none fixed rounded-2xl" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }} aria-hidden />
        : <div className="tour-dim pointer-events-none absolute inset-0" aria-hidden />}
      <div ref={box} className={`fixed ${ready ? "" : "opacity-0"}`} style={style}>
      <div key={idx} className={`tour-bubble rounded-[22px] border border-border bg-[var(--color-sheet)] p-4 shadow-[var(--card-shadow)] ${ready ? "is-in" : ""}`}>
        <div className="flex items-start gap-3">
          <Buru size={idx === 0 || last ? 64 : 48} mood={idx === 0 ? "surprise" : "breathe"} glow={false} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted">{idx + 1} de {steps.length}</p>
            <h2 id="tour-title" className="mt-0.5 font-display text-[1.25rem] leading-tight">{step.title}</h2>
            <p id="tour-body" className="mt-1 text-[15px] leading-snug text-foreground/85">{step.body}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2">
          {!last && <button type="button" onClick={finish} className="min-h-11 rounded-full px-3 text-sm font-semibold text-muted hover:text-foreground">Saltar</button>}
          <span className="flex flex-1 justify-center gap-1" aria-hidden>
            {steps.map((s, i) => <i key={s.id} className={`block size-1.5 rounded-full ${i === idx ? "bg-accent" : "bg-[var(--color-contour)]"}`} />)}
          </span>
          <button ref={primary} type="button" onClick={next} className="key-primary press min-h-11 rounded-full px-5 text-sm font-bold">{last ? "Hecho" : "Siguiente"}</button>
        </div>
      </div>
      </div>
    </div>
  );
}
