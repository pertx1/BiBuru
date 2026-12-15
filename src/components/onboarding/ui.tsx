"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Piezas comunes de la bienvenida (sin Zod: es cliente). */

/** Pantalla con contenido y pie fijo con el botón principal. `bare`: el pie sin cristal (escenas a pantalla completa). */
export function Screen({ children, footer, bare, className }: { children: React.ReactNode; footer: React.ReactNode; bare?: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-1 flex-col", bare && "ob-bare")}>
      <div className={cn("flex flex-1 flex-col pt-5", className)}>{children}</div>
      <div className="ob-footer sticky bottom-0 z-10 -mx-5 flex flex-col gap-1.5 px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{footer}</div>
    </div>
  );
}

/** Palabra clave en azul que se enciende y se subraya con luz (056). */
export function Hl({ children }: { children: React.ReactNode }) {
  return (
    <span className="ob-kw text-accent">
      {children}
      <svg className="ob-spark text-accent" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" /></svg>
    </span>
  );
}

export function Title({ children, sub, align = "center", size = "md" }: { children: React.ReactNode; sub?: React.ReactNode; align?: "center" | "left"; size?: "md" | "lg" }) {
  return (
    <div className={cn("flex flex-col gap-2", align === "center" ? "text-center" : "text-left")}>
      <h1 className={cn("font-display", size === "lg" ? "text-[2.4rem] leading-[1.02]" : "text-[1.95rem] leading-[1.06]")}>{children}</h1>
      {sub && <p className="text-[0.95rem] leading-snug text-muted">{sub}</p>}
    </div>
  );
}

/**
 * Botón principal (cápsula azul). Cuando pasa de apagado a encendido «se despierta» (074): rebote, brillo y flecha.
 * `soft`: no se deshabilita de verdad (para poder avisar con la sacudida, 078); solo se ve apagado.
 */
export function Primary({ children, disabled, soft, arrow, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { soft?: boolean; arrow?: boolean }) {
  const [woke, setWoke] = useState(0);
  const was = useRef(disabled);
  useEffect(() => {
    if (was.current && !disabled) setWoke((w) => w + 1); // animación al encenderse (074)
    was.current = disabled;
  }, [disabled]);
  return (
    <button key={woke} type="button" {...p} disabled={soft ? false : disabled}
      className={cn(
        "key-primary relative flex min-h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-accent px-6 text-base font-semibold text-accent-foreground transition-[transform,opacity] duration-200 active:scale-[0.98]",
        disabled && "opacity-45 active:scale-100", woke > 0 && "ob-wake", className,
      )}>
      {woke > 0 && <span className="ob-shine" aria-hidden />}
      {children}
      {arrow && <ArrowRight className={cn("size-5 transition-transform duration-300", disabled ? "" : "translate-x-0.5")} aria-hidden />}
    </button>
  );
}

export function Ghost({ children, className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...p} className={cn("min-h-11 w-full rounded-full text-[0.95rem] font-medium text-muted", className)}>{children}</button>;
}

/** Escena a pantalla completa detrás del contenido (Noche aunque el sistema esté en claro, o azul total). */
export function Scene({ kind, stars }: { kind: "night" | "blue"; stars?: boolean }) {
  return <div aria-hidden className={cn("ob-scene", kind === "night" ? "ob-scene-night" : "ob-scene-blue", stars && "ob-stars")} />;
}

/** Puntos del carrusel: el activo se estira como una gota hacia el siguiente (055). */
export function Dots({ n, i, light }: { n: number; i: number; light?: boolean }) {
  return (
    <div className="flex justify-center gap-1.5" aria-hidden>
      {Array.from({ length: n }, (_, k) => (
        k === i
          ? <span key={`on-${i}`} className={cn("ob-worm h-1.5 w-6 rounded-full", light ? "bg-white" : "bg-accent")} />
          : <span key={k} className={cn("h-1.5 w-1.5 rounded-full", light ? "bg-white/40" : "bg-fill-strong")} />
      ))}
    </div>
  );
}

/** Interruptor con muelle (084): la perilla se estira al arrancar. */
export function Switch({ on, className }: { on: boolean; className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-flex h-7 w-12 shrink-0 rounded-full", on ? "bg-accent" : "bg-fill-strong", className)}>
      <span className={cn("absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-[0_2px_6px_rgb(10_26_74/0.25)] transition-transform duration-300 [transition-timing-function:var(--ob-spring)]", on && "translate-x-5")} />
    </span>
  );
}

/** Tick dentro de un círculo (lista de hechos). */
export function Tick({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-3.5", className)} aria-hidden fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.2 4.2L19 7" /></svg>
  );
}

/** Cifra con separador de miles siempre («1.000», no «1000»). */
export const thousands = (n: number) => n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);

/** Hoy en texto («lunes, 15 de diciembre»). */
export function longDate(iso: string): string {
  return new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}
