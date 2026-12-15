"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const ROTATE_MS = 9000;

/**
 * Selector Empieza · Vende · Crea de /conoce. Rota solo cada 9 s mientras se ve (y no con «reducir movimiento»);
 * en cuanto tocas una pestaña, deja de rotar. Los paneles llegan pintados del servidor (mini interfaces en CSS):
 * al cambiar, el panel vuelve a mostrarse y su bucle empieza de cero. Sin JS se ve el primero.
 */
export function DemoSwitch({ tabs }: { tabs: { id: string; label: string; panel: React.ReactNode }[] }) {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !ref.current) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const io = new IntersectionObserver(([e]) => {
      clearInterval(timer);
      setAuto(e.isIntersecting);
      if (e.isIntersecting) timer = setInterval(() => setI((n) => (n + 1) % tabs.length), ROTATE_MS);
    });
    io.observe(ref.current);
    const stop = () => { io.disconnect(); clearInterval(timer); setAuto(false); };
    ref.current.addEventListener("pointerdown", stop, { once: true });
    ref.current.addEventListener("keydown", stop, { once: true });
    return () => { io.disconnect(); clearInterval(timer); };
  }, [tabs.length]);
  return (
    <div ref={ref} className="flex flex-col items-center gap-5">
      <div role="tablist" aria-label="Qué quieres ver" className="glass inline-flex rounded-full p-1">
        {tabs.map((t, n) => (
          <button key={t.id} type="button" role="tab" id={`lp-tab-${t.id}`} aria-controls={`lp-panel-${t.id}`} aria-selected={n === i}
            onClick={() => setI(n)} style={{ "--lp-rotate": `${ROTATE_MS}ms` } as React.CSSProperties}
            className={cn("lp-tab press relative min-h-11 overflow-hidden rounded-full px-5 text-base font-medium", n === i ? "key-primary" : "text-muted hover:text-foreground")}>
            {t.label}
            {n === i && auto && <span key={i} className="lp-tab-fill absolute inset-x-3 bottom-1 h-0.5 rounded-full bg-white/70" data-auto="" aria-hidden />}
          </button>
        ))}
      </div>
      {tabs.map((t, n) => (
        <div key={t.id} role="tabpanel" id={`lp-panel-${t.id}`} aria-labelledby={`lp-tab-${t.id}`} hidden={n !== i} className="w-full">{t.panel}</div>
      ))}
    </div>
  );
}
