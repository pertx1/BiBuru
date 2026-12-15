"use client";

import { Camera, Delete, Minus, Music2, Play, Plus, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { formatEUR } from "@/lib/money";
import { GOAL_NETWORKS, type GoalNetwork } from "@/lib/onboarding/catalog";
import { AVG_TICKET_EUR, clampGoal, goalEquivalents, sliderToValue, typeDigit, valueToSlider, type GoalSpec } from "@/lib/onboarding/plan";
import { addMonths, formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Buru } from "./buru";
import { Ghost, Hl, Primary, Screen, Title, thousands } from "./ui";

const NET_ICONS: Record<GoalNetwork, LucideIcon> = { tiktok: Music2, instagram: Camera, youtube: Play };
const eur = (n: number) => `${thousands(n)} €`;

/** Punto del arco (grados, 0 = derecha, sentido horario como en SVG). */
function pt(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
function arc(cx: number, cy: number, r: number, from: number, sweep: number) {
  const a = pt(cx, cy, r, from), b = pt(cx, cy, r, from + sweep);
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/**
 * Medidor que se gira con el dedo (051 + 058): arco con marcas, relleno hasta la cifra y un tirador blanco que se arrastra
 * alrededor. Escala logarítmica (más fina abajo). Con teclado: flechas.
 */
function Dial({ spec, value, onChange, start, sweep, children, label }: { spec: GoalSpec; value: number; onChange: (v: number) => void; start: number; sweep: number; children: React.ReactNode; label: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const S = 300, c = S / 2, r = 116;
  const t = valueToSlider(spec, value);
  const knob = pt(c, c, r, start + sweep * t);

  function fromPointer(e: React.PointerEvent) {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const x = ((e.clientX - box.left) / box.width) * S - c, y = ((e.clientY - box.top) / box.height) * S - c;
    const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    let rel = (deg - start + 720) % 360;
    if (rel > sweep) rel = rel - sweep > (360 - sweep) / 2 ? 0 : sweep;
    onChange(sliderToValue(spec, rel / sweep));
  }
  const ticks = Array.from({ length: Math.floor(sweep / 10) + 1 }, (_, i) => start + i * 10);

  return (
    <div className="pointer-events-none relative mx-auto aspect-square w-full max-w-[17.5rem]">
      <svg ref={ref} viewBox={`0 0 ${S} ${S}`} className="pointer-events-none absolute inset-0 size-full touch-none overflow-visible">
        <defs>
          <linearGradient id="ob-dial" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="var(--color-accent-2)" /><stop offset="1" stopColor="var(--color-accent)" /></linearGradient>
        </defs>
        {ticks.map((d, i) => { const a = pt(c, c, r + 16, d), b = pt(c, c, r + (i % 3 === 0 ? 26 : 21), d); const lit = (d - start) / sweep <= t; return <line key={d} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={lit ? "var(--color-accent)" : "var(--muted)"} strokeWidth={i % 3 === 0 ? 2.4 : 1.4} strokeLinecap="round" opacity={lit ? 0.9 : 0.35} />; })}
        <path d={arc(c, c, r, start, sweep)} fill="none" stroke="var(--glass-line)" strokeWidth="22" strokeLinecap="round" />
        <path d={arc(c, c, r, start, sweep)} fill="none" stroke="var(--fill-strong)" strokeWidth="22" strokeLinecap="round" />
        {t > 0.005 && <path d={arc(c, c, r, start, Math.max(0.5, sweep * t))} fill="none" stroke="url(#ob-dial)" strokeWidth="22" strokeLinecap="round" />}
        <path d={arc(c, c, r, start, sweep)} fill="none" stroke="transparent" strokeWidth="56" strokeLinecap="round" className="cursor-grab" style={{ pointerEvents: "stroke" }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e); }} />
        <circle cx={knob.x} cy={knob.y} r="17" fill="#fff" stroke="var(--color-accent)" strokeWidth="4" style={{ filter: "drop-shadow(0 4px 10px rgb(25 81 252 / 0.5))" }} />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
      <button type="button" role="slider" aria-label={label} aria-valuemin={spec.min} aria-valuemax={spec.max} aria-valuenow={value} aria-valuetext={label.includes("€") ? eur(value) : thousands(value)}
        className="pointer-events-auto absolute size-11 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 focus-visible:opacity-100"
        style={{ left: `${(knob.x / S) * 100}%`, top: `${(knob.y / S) * 100}%` }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); onChange(clampGoal(spec, value + spec.step)); }
          if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); onChange(clampGoal(spec, value - spec.step)); }
        }} />
    </div>
  );
}

function Stepper({ dir, onClick, label }: { dir: -1 | 1; onClick: () => void; label: string }) {
  const I = dir < 0 ? Minus : Plus;
  return <button type="button" onClick={onClick} aria-label={label} className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-accent active:scale-95"><I className="size-5" aria-hidden /></button>;
}

/** Teclado para escribir la cifra (055). */
function Keypad({ spec, value, onChange, onDone }: { spec: GoalSpec; value: number; onChange: (v: number) => void; onDone: () => void }) {
  const eq = goalEquivalents(value);
  return (
    <Screen footer={<Primary onClick={onDone} disabled={value < spec.min}>{value < spec.min ? `Mínimo ${eur(spec.min)}` : "Listo"}</Primary>}>
      <Title>Escribe tu <Hl>objetivo</Hl></Title>
      <p className="mt-5 text-center font-display text-[3.6rem] leading-none tracking-[-0.04em] tabular-nums" aria-live="polite">
        {thousands(value)}<span className="mx-0.5 inline-block h-[0.8em] w-[3px] translate-y-[0.08em] animate-pulse bg-accent align-baseline" aria-hidden /><span className="text-muted"> €</span>
      </p>
      <p className="mt-1 text-center text-sm text-muted">al mes</p>
      <div className="mt-4 flex items-center gap-3">
        <Buru size={44} mood="still" glow={false} />
        <p key={eq.day} className="ob-drop-msg rounded-2xl border border-border bg-surface px-3.5 py-2.5 text-sm">{value ? <>Son <b>{formatEUR(eq.day * 100)}</b> al día.</> : "Escribe una cifra redonda."}</p>
      </div>
      <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "del"].map((k) => (
          <button key={k} type="button" aria-label={k === "del" ? "Borrar" : k} onClick={() => onChange(typeDigit(value, k, spec.max))}
            className={cn("flex min-h-14 items-center justify-center rounded-2xl font-display text-2xl active:scale-95", k === "del" || k === "00" ? "text-muted" : "border border-border bg-surface")}>
            {k === "del" ? <Delete className="size-6" aria-hidden /> : k}
          </button>
        ))}
      </div>
    </Screen>
  );
}

/** Objetivo de facturación: medidor que se gira (051/058), teclado (055) y «así de cerca está» (057). */
export function GoalStep({ spec, value, setValue, network, setNetwork, onNext, onSkip, bizName, today }: {
  spec: GoalSpec; value: number; setValue: (v: number) => void; network: GoalNetwork; setNetwork: (n: GoalNetwork) => void;
  onNext: () => void; onSkip: () => void; bizName: string; today: string;
}) {
  const [mode, setMode] = useState<"dial" | "keys" | "check">("dial");
  const [typed, setTyped] = useState(0);
  const revenue = spec.type === "revenue";
  const eq = goalEquivalents(value);

  if (mode === "keys") return <Keypad spec={spec} value={typed} onChange={setTyped} onDone={() => { setValue(clampGoal(spec, typed)); setMode("dial"); }} />;

  if (mode === "check") {
    const [y, m] = today.split("-").map(Number);
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const day = Number(today.slice(8, 10));
    const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const month = new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
    return (
      <Screen footer={<><Primary onClick={onNext} arrow>Puedo con ello</Primary><Ghost onClick={() => { setValue(clampGoal(spec, value * 0.8)); setMode("dial"); }}>Bajar un poco</Ghost></>}>
        <Title>Así de <Hl>cerca</Hl> está</Title>
        <p className="mt-3 text-center font-display text-[3rem] leading-none tracking-[-0.04em] tabular-nums">{eur(value)}</p>
        <p className="mt-1 text-center text-sm text-muted">al mes es lo mismo que…</p>
        <ul className="mt-5 flex flex-col gap-2.5">
          {[
            { big: `${formatEUR(eq.day * 100)} al día`, small: "Contando los 30 días del mes" },
            { big: `${eq.ordersPerDay} ${eq.ordersPerDay === 1 ? "pedido" : "pedidos"} al día`, small: `Si cada pedido es de unos ${formatEUR(AVG_TICKET_EUR * 100)}` },
            { big: `${formatEUR(eq.week * 100)} a la semana`, small: `Y ${formatEUR(eq.year * 100)} en un año` },
          ].map((r, i) => (
            <li key={r.big} className="ob-piece rounded-2xl border border-border bg-surface px-4 py-3" style={{ "--i": i } as React.CSSProperties}>
              <p className="font-display text-xl">{r.big}</p><p className="text-sm text-muted">{r.small}</p>
            </li>
          ))}
        </ul>
        <div className="ob-piece mt-2.5 rounded-2xl border border-border bg-surface p-4" style={{ "--i": 3 } as React.CSSProperties}>
          <p className="flex justify-between text-sm"><span className="capitalize">{month}</span><span className="text-muted">{daysIn - day + 1} días por delante</span></p>
          <div className="mt-3 grid grid-cols-7 gap-1.5" aria-hidden>
            {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
            {Array.from({ length: daysIn }, (_, i) => <span key={i} className={cn("h-4 rounded-md", i + 1 < day ? "bg-fill-strong opacity-50" : i + 1 === day ? "key-primary" : "border border-dashed border-[var(--color-contour)]")} />)}
          </div>
        </div>
      </Screen>
    );
  }

  const step = (d: -1 | 1) => setValue(clampGoal(spec, value + d * (value >= 10000 ? spec.step * 10 : spec.step)));
  const presets = revenue ? [500, 1000, 2500, 5000] : [1000, 5000, 10000, 50000];
  const deadline = addMonths(today, 6);
  const netLabel = GOAL_NETWORKS.find((g) => g.id === network)?.label ?? "";

  return (
    <Screen footer={<>
      <Primary onClick={() => (revenue ? setMode("check") : onNext())} arrow>{revenue ? "Fijar objetivo" : `Fijar ${thousands(value)} seguidores`}</Primary>
      <Ghost onClick={onSkip}>Ahora no</Ghost>
    </>}>
      {revenue
        ? <Title sub={`Al mes, sumando todos los pedidos de ${bizName}.`}>¿Cuánto quieres <Hl>facturar</Hl>?</Title>
        : <Title align="left">¿A cuántos <Hl>seguidores</Hl> quieres llegar?</Title>}
      {!revenue && (
        <div className="mt-4 flex gap-2" role="radiogroup" aria-label="Red">
          {GOAL_NETWORKS.map((g) => { const I = NET_ICONS[g.id]; const on = network === g.id; return (
            <button key={g.id} type="button" role="radio" aria-checked={on} onClick={() => setNetwork(g.id)}
              className={cn("inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold", on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}><I className="size-4" aria-hidden />{g.label}</button>
          ); })}
        </div>
      )}
      <div className="mt-3">
        <Dial spec={spec} value={value} onChange={setValue} start={revenue ? 150 : -90} sweep={revenue ? 240 : 330} label={revenue ? "Objetivo en € al mes" : "Seguidores"}>
          {revenue ? (
            <span className="mt-10 text-xs text-muted">Arrastra el punto blanco</span>
          ) : (
            <>
              <span className="font-display text-[2.6rem] leading-none tracking-[-0.04em] tabular-nums">{thousands(value)}</span>
              <span className="mt-1 text-sm text-muted">seguidores en {netLabel}</span>
            </>
          )}
        </Dial>
      </div>
      {revenue && (
        <div className="relative z-10 -mt-14 flex items-center justify-between gap-2">
          <Stepper dir={-1} onClick={() => step(-1)} label="Menos" />
          <button type="button" onClick={() => { setTyped(0); setMode("keys"); }} className="flex min-w-0 flex-col items-center" aria-label={`${eur(value)} al mes. Toca para escribir la cifra`}>
            <span key={value} className="font-display text-[3.1rem] leading-none tracking-[-0.04em] tabular-nums">{eur(value)}</span>
            <span className="mt-1 text-sm text-muted">al mes · {formatEUR(eq.day * 100)} al día</span>
          </button>
          <Stepper dir={1} onClick={() => step(1)} label="Más" />
        </div>
      )}
      <div className={cn("mt-4 grid gap-1.5", revenue ? "grid-cols-5" : "grid-cols-4")}>
        {presets.map((p) => (
          <button key={p} type="button" onClick={() => setValue(p)} className={cn("min-h-11 rounded-full border px-1 text-[0.8rem] font-semibold", value === p ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}>
            {revenue ? eur(p) : thousands(p)}
          </button>
        ))}
        {revenue && <button type="button" onClick={() => { setTyped(0); setMode("keys"); }} className="min-h-11 rounded-full border border-border bg-surface text-[0.8rem] font-semibold">Otra</button>}
      </div>
      {!revenue && (
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-border bg-surface px-4 py-3"><p className="text-xs text-muted">Si lo quieres para el</p><p className="num mt-0.5 text-lg font-semibold">{formatDate(deadline)}</p></div>
          <div className="rounded-2xl border border-border bg-surface px-4 py-3"><p className="text-xs text-muted">Al mes, unos</p><p className="mt-0.5 font-display text-xl tabular-nums">+{thousands(Math.ceil(value / 6 / 10) * 10)}</p></div>
        </div>
      )}
      {revenue && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-2.5 text-sm">
          <Buru size={36} mood="still" glow={false} /><span>En Inicio verás cuánto llevas y cuánto te falta. Lo cambias cuando quieras.</span>
        </div>
      )}
    </Screen>
  );
}
