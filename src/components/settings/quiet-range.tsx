"use client";

import { Moon, Sun } from "lucide-react";

const STEP = 15;
const DAY = 24 * 60;
export const toMinutes = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return ((h || 0) * 60 + (m || 0)) % DAY; };
export const toHHMM = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** Posición del centro de un asa de 36 px sobre la pista (la misma que el thumb nativo). */
const at = (min: number) => `calc(18px + (100% - 36px) * ${min / DAY})`;

/**
 * Horas de silencio como franja arrastrable (pantallas-b/094): una pista de 24 h con la luna (empieza) y el sol (acaba).
 * Si cruza la medianoche (23:00 → 08:00) se pinta en dos trozos. Debajo de cada asa hay un `<input type="range">`
 * transparente: se arrastra con el dedo, con el teclado (flechas, de 15 en 15 min) y lo lee el lector de pantalla.
 */
export function QuietRange({ start, end, onChange }: { start: string; end: string; onChange: (start: string, end: string) => void }) {
  const s = toMinutes(start), e = toMinutes(end);
  const segs: [number, number][] = s === e ? [] : s < e ? [[s, e]] : [[s, DAY], [0, e]];
  const knob = (v: number, icon: React.ReactNode) => (
    <span className="quiet-knob pointer-events-none absolute top-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-[var(--color-paper-2)] text-accent shadow-[var(--key-edge)]" style={{ left: at(v) }} aria-hidden>{icon}</span>
  );
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-6 text-xs" aria-hidden>
        <span className="num absolute -translate-x-1/2" style={{ left: at(s) }}>{toHHMM(s)}</span>
        <span className="num absolute -translate-x-1/2" style={{ left: at(e) }}>{toHHMM(e)}</span>
      </div>
      <div className="quiet-range">
        <span className="absolute inset-x-[18px] top-1/2 h-2 -translate-y-1/2 rounded-full bg-fill" aria-hidden />
        {segs.map(([a, b]) => (
          <span key={a} className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-accent" style={{ left: at(a), width: `calc((100% - 36px) * ${(b - a) / DAY})` }} aria-hidden />
        ))}
        <input type="range" min={0} max={DAY - STEP} step={STEP} value={s} aria-label="Empieza el silencio" aria-valuetext={toHHMM(s)} onChange={(ev) => onChange(toHHMM(Number(ev.target.value)), end)} />
        {knob(s, <Moon className="size-4" />)}
        <input type="range" min={0} max={DAY - STEP} step={STEP} value={e} aria-label="Acaba el silencio" aria-valuetext={toHHMM(e)} onChange={(ev) => onChange(start, toHHMM(Number(ev.target.value)))} />
        {knob(e, <Sun className="size-4" />)}
      </div>
      <div className="num flex justify-between px-[18px] text-[11px] text-muted" aria-hidden><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    </div>
  );
}

/** Interruptor accesible (role="switch"). */
export function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className="flex min-h-11 shrink-0 items-center md:min-h-9">
      <span className={`relative flex h-8 w-[3.25rem] items-center rounded-full p-1 transition-colors ${on ? "key-primary" : "bg-fill-strong"}`}>
        <span className={`size-6 rounded-full bg-white shadow-[0_1px_3px_rgb(10_26_74/0.3)] transition-transform duration-200 ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}
