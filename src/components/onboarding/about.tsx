"use client";

import { Check, Pencil, Plus } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { STAGES, USE_CASES, type Stage, type UseCase } from "@/lib/onboarding/catalog";
import { cn } from "@/lib/utils";
import { STAGE_ICONS, USE_ICONS } from "./icons";
import { Hl, Primary, Screen, Title } from "./ui";

/**
 * «Hola, me llamo»: la etiqueta donde se escribe el nombre (012); cada letra salta al aparecer (071) y, si falta,
 * la etiqueta tiembla con el filo rojo (078).
 */
export function NameStep({ name, setName, onNext }: { name: string; setName: (v: string) => void; onNext: () => void }) {
  const [shake, setShake] = useState(0);
  const [focus, setFocus] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ok = name.trim().length > 0;
  const go = () => (ok ? onNext() : setShake((n) => n + 1));
  return (
    <Screen footer={<Primary soft disabled={!ok} onClick={go}>{ok ? "Encantado, Buru" : "Escribe tu nombre"}</Primary>}>
      <div className={cn("ob-lift", focus && "-translate-y-3")}>
        <Title sub="Así te saludará cada mañana.">Preséntate a <Hl>Buru</Hl></Title>
      </div>
      <div key={shake} className={cn("relative mx-auto mt-9 w-full max-w-[20rem]", shake > 0 && "ob-shake")}>
        <div className={cn("-rotate-[3.5deg] overflow-hidden rounded-[26px] bg-white text-[#0a1a4a] shadow-[0_30px_60px_-24px_rgb(25_81_252/0.65),inset_0_0_0_1px_rgb(255_255_255/0.8)]", shake > 0 && !ok && "ring-2 ring-bad")}
          onClick={() => input.current?.focus()}>
          <div className="key-primary px-5 pt-4 pb-3 text-center text-white">
            <p className="font-display text-[1.9rem] leading-none">Hola</p>
            <p className="mt-1 text-sm text-white/85">me llamo</p>
          </div>
          <div className="relative flex h-32 items-center justify-center px-6">
            <p aria-hidden className="pointer-events-none max-w-full truncate font-display text-[3rem] leading-none tracking-[-0.03em]">
              {name ? Array.from(name).map((ch, k) => <span key={k} className="ob-letter">{ch}</span>) : <span className="text-[#0a1a4a]/25">Tu nombre</span>}
            </p>
            <input ref={input} value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} onKeyDown={(e) => e.key === "Enter" && go()}
              onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} autoComplete="given-name" aria-label="Tu nombre" enterKeyHint="next"
              className="absolute inset-0 w-full bg-transparent px-6 text-center font-display text-[3rem] tracking-[-0.03em] text-transparent caret-[#1951fc] outline-none" />
            <span className="absolute right-6 bottom-6 left-6 border-b-2 border-dashed border-[#8fb0ff]" aria-hidden />
            <Image src="/brand/buru-128.webp" alt="" width={44} height={44} className={cn("absolute right-3 bottom-2 size-11", ok && "ob-wave")} key={ok ? "on" : "off"} />
          </div>
        </div>
        {shake > 0 && !ok && <p key={`m${shake}`} className="ob-drop-msg mt-4 text-center text-sm font-medium text-bad" role="alert">Dime cómo te llamas para seguir.</p>}
      </div>
      <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted"><Pencil className="size-4" aria-hidden />Toca la etiqueta para escribir</p>
    </Screen>
  );
}

/** Para qué: losetas de dos columnas con el icono en una burbuja que crece al elegir (015 + 018). Varias a la vez. */
export function UseStep({ nick, value, onChange, onNext }: { nick: string; value: UseCase[]; onChange: (v: UseCase[]) => void; onNext: () => void }) {
  const [last, setLast] = useState<UseCase | null>(null);
  const n = value.length;
  return (
    <Screen footer={<Primary onClick={onNext} disabled={!n}>{n ? <>Continuar · <span key={n} className="ob-roll">{n}</span> {n === 1 ? "elegida" : "elegidas"}</> : "Elige al menos una"}</Primary>}>
      <Title align="left" sub="Marca todo lo que encaje contigo.">{nick ? <>{nick}, ¿para qué vas a <Hl>usar BiBuru</Hl>?</> : <>¿Para qué vas a <Hl>usar BiBuru</Hl>?</>}</Title>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {USE_CASES.map((u, k) => {
          const Icon = USE_ICONS[u.id];
          const on = value.includes(u.id);
          const wide = k === USE_CASES.length - 1 && USE_CASES.length % 2 === 1;
          return (
            <button key={u.id} type="button" role="checkbox" aria-checked={on}
              onClick={() => { setLast(on ? null : u.id); onChange(on ? value.filter((x) => x !== u.id) : [...value, u.id]); }}
              className={cn("ob-piece relative flex rounded-[22px] border p-4 text-left active:scale-[0.98]",
                wide ? "col-span-2 min-h-20 flex-row items-center gap-4" : "min-h-[9.5rem] flex-col justify-between",
                on ? "key-primary border-transparent bg-accent text-accent-foreground" : "border-border bg-surface", on && last === u.id && "ob-beat")}
              style={{ "--i": k } as React.CSSProperties}>
              {on && last === u.id && <span className="ob-ring" aria-hidden />}
              <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-full transition-transform duration-300 [transition-timing-function:var(--ob-spring)]",
                on ? "scale-[1.15] bg-white/20" : "bg-accent-soft text-accent")}>
                <Icon className="size-6" aria-hidden />
              </span>
              <span className={cn("flex min-w-0 flex-col", wide && "flex-1")}>
                <span className="font-display text-[1.12rem] leading-tight">{u.label}</span>
                <span className={cn("mt-0.5 text-[0.8rem] leading-snug", on ? "text-white/85" : "text-muted")}>{u.hint}</span>
              </span>
              <span className={cn("absolute top-3 right-3 flex size-7 items-center justify-center rounded-full", on ? "bg-white text-accent" : "border-2 border-border")} aria-hidden>
                {on ? <Check className="ob-check size-4" strokeWidth={3} /> : <Plus className="size-3.5 text-muted" />}
              </span>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

/* Camino (023): de la idea (abajo) a varias cosas (arriba). Coordenadas en el viewBox 340×230. */
const PATH = "M40 208 C 190 212, 320 200, 296 164 C 272 128, 70 134, 66 98 C 62 62, 280 66, 300 26";
const NODES: Record<Stage, { x: number; y: number; t: number; side: "l" | "r" }> = {
  idea: { x: 40, y: 208, t: 0, side: "r" },
  starting: { x: 296, y: 164, t: 0.36, side: "l" },
  growing: { x: 66, y: 98, t: 0.66, side: "r" },
  several: { x: 300, y: 26, t: 1, side: "l" },
};

/** En qué punto: el camino con cuatro hitos (023) + carrusel con lo que Buru prepara en cada uno (024). */
export function StageStep({ value, onChange, onNext }: { value: string | null; onChange: (v: Stage) => void; onNext: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const programmatic = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const cur = STAGES.find((s) => s.id === value) ?? null;
  const progress = cur ? NODES[cur.id].t : 0;

  function scrollTo(id: Stage) {
    const el = row.current?.querySelector<HTMLElement>(`[data-stage="${id}"]`);
    if (!el || !row.current) return;
    programmatic.current = true;
    row.current.scrollTo({ left: el.offsetLeft - (row.current.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
    window.setTimeout(() => { programmatic.current = false; }, 500);
  }
  useEffect(() => { if (value) scrollTo(value as Stage); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- solo al entrar

  function onScrollEnd() {
    if (programmatic.current || !row.current) return;
    const r = row.current;
    const mid = r.scrollLeft + r.clientWidth / 2;
    let best: Stage | null = null; let dist = Infinity;
    r.querySelectorAll<HTMLElement>("[data-stage]").forEach((el) => { const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - mid); if (d < dist) { dist = d; best = el.dataset.stage as Stage; } });
    if (best && best !== value) onChange(best);
  }

  return (
    <Screen footer={<Primary onClick={onNext} disabled={!value}>{value ? "Este soy yo" : "Toca tu punto del camino"}</Primary>}>
      <Title align="left" sub="Toca tu hito o desliza las tarjetas.">¿Por dónde vas en el <Hl>camino</Hl>?</Title>
      <div className="relative mx-auto mt-4 aspect-[340/230] w-full max-w-[22rem]">
        <svg viewBox="0 0 340 230" className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <path d={PATH} fill="none" stroke="var(--glass-line)" strokeWidth="16" strokeLinecap="round" className="dark:opacity-60" />
          <path d={PATH} fill="none" stroke="var(--color-accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray="2 9" opacity="0.45" />
          <path d={PATH} fill="none" stroke="var(--color-accent)" strokeWidth="5" strokeLinecap="round" pathLength={1}
            strokeDasharray="1 1" strokeDashoffset={1 - progress} style={{ transition: "stroke-dashoffset 700ms var(--ob-soft)" }} />
        </svg>
        {STAGES.map((s) => {
          const n = NODES[s.id];
          const Icon = STAGE_ICONS[s.id];
          const on = value === s.id;
          return (
            <div key={s.id} className="absolute" style={{ left: `${(n.x / 340) * 100}%`, top: `${(n.y / 230) * 100}%` }}>
              <button type="button" role="radio" aria-checked={on} aria-label={s.label} onClick={() => { onChange(s.id); scrollTo(s.id); }}
                className={cn("absolute -top-6 -left-6 flex size-12 items-center justify-center rounded-full transition-transform duration-300 active:scale-95",
                  on ? "key-primary scale-110 text-white" : "border border-border bg-surface text-accent")}>
                <Icon className="size-5" aria-hidden />
              </button>
              <div className={cn("pointer-events-none absolute -top-5 w-[8.5rem] text-[0.78rem] leading-tight", n.side === "r" ? "left-8" : "right-8 text-right")}>
                <p className="font-semibold">{s.label}</p>
                {on && <span key={s.id} className="ob-saved mt-1 rounded-full bg-[#0a1a4a] px-2.5 py-0.5 text-[0.72rem] font-semibold text-white dark:bg-white dark:text-[#0a1a4a]">Estás aquí</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div ref={row} onScroll={() => { window.clearTimeout(timer.current); timer.current = window.setTimeout(onScrollEnd, 140); }}
        className="-mx-5 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[11%] pb-2 [scrollbar-width:none]">
        {STAGES.map((s) => {
          const Icon = STAGE_ICONS[s.id];
          const on = value === s.id;
          return (
            <button key={s.id} type="button" data-stage={s.id} onClick={() => { onChange(s.id); scrollTo(s.id); }} aria-label={`${s.label}: ${s.hint}`}
              className={cn("w-[78%] shrink-0 snap-center rounded-[24px] border border-border bg-surface p-4 text-left transition-[opacity,transform] duration-300", on ? "opacity-100" : "scale-[0.96] opacity-70")}>
              <span className="flex items-center gap-3">
                <span className={cn("flex size-11 items-center justify-center rounded-2xl", on ? "key-primary text-white" : "bg-accent-soft text-accent")}><Icon className="size-5" aria-hidden /></span>
                <span className="min-w-0"><span className="block font-display text-[1.2rem] leading-tight">{s.label}</span><span className="block text-[0.8rem] text-muted">{s.hint}</span></span>
              </span>
              <span className="mt-3 block border-t border-border pt-2.5 text-[0.75rem] text-muted">Te preparo</span>
              {s.prep.map((p) => <span key={p} className="mt-1 flex items-start gap-2 text-[0.85rem]"><Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />{p}</span>)}
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
