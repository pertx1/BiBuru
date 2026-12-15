"use client";

import { Check, Flag, Lock } from "lucide-react";
import { useState } from "react";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { Buru } from "./buru";
import { Hl, Primary, Screen } from "./ui";

const CONFETTI_COLORS = ["#1951fc", "#3781fc", "#9fe1ff", "#ffffff", "#5cc8ff", "#8fb0ff"];

/** Confeti propio y sobrio (089): papelitos azules y blancos que caen girando. Posiciones fijas (sin azar en el render). */
function Confetti() {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-[70vh] overflow-hidden" aria-hidden>
      {Array.from({ length: 34 }, (_, i) => {
        const left = (i * 37) % 100, drift = ((i * 53) % 120) - 60, rot = 240 + ((i * 71) % 480), dur = 2.2 + ((i * 13) % 14) / 10;
        return <span key={i} className={cn("ob-confetti", i % 3 === 0 && "h-2 w-2 rounded-full")}
          style={{ left: `${left}%`, background: CONFETTI_COLORS[i % CONFETTI_COLORS.length], "--x": `${drift}px`, "--r": `${rot}deg`, "--d": `${dur}s`, "--i": i % 12, boxShadow: "0 0 0 1px rgb(25 81 252 / 0.12)" } as React.CSSProperties} />;
      })}
    </div>
  );
}

/** Final: confeti con lo creado y el siguiente paso (089 + 091); después, la tarjeta de bienvenida (092) y el camino (095). */
export function DoneStep({ nick, bizName, created, firstStep, path, goalText, today, onEnter }: {
  nick: string; bizName: string | null; created: string[]; firstStep: string | null; path: { label: string; done: boolean }[];
  goalText: string | null; today: string; onEnter: () => void;
}) {
  const [phase, setPhase] = useState<"party" | "card">("party");
  const [leaving, setLeaving] = useState(false);

  if (phase === "party") {
    return (
      <Screen footer={<Primary onClick={() => setPhase("card")} arrow>Ver mi tarjeta</Primary>}>
        <Confetti />
        <div className="relative z-[1] flex flex-col items-center text-center">
          <Buru size={150} mood="surprise" priority />
          <h1 className="mt-4 font-display text-[2.4rem] leading-[1.02]">¡Ya está{nick ? <>, <Hl>{nick}</Hl></> : ""}!</h1>
          <p className="mt-2 text-muted">{bizName ? `${bizName} tiene su sitio. ` : ""}Esto es lo que te he preparado:</p>
          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {created.map((c, i) => (
              <li key={c} className="ob-piece inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-2 text-sm" style={{ "--i": i + 2 } as React.CSSProperties}>
                <Check className="size-4 text-good" aria-hidden />{c}
              </li>
            ))}
          </ul>
        </div>
        {firstStep && (
          <div className="ob-piece relative mt-auto flex items-start gap-3 rounded-[22px] border border-border bg-surface p-4 text-left" style={{ "--i": created.length + 3 } as React.CSSProperties}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent"><Flag className="size-5" aria-hidden /></span>
            <span><span className="block font-semibold">Lo primero: {firstStep.charAt(0).toLowerCase() + firstStep.slice(1)}</span><span className="block text-sm text-muted">Te lo dejo en Tareas para que no se te pase.</span></span>
          </div>
        )}
      </Screen>
    );
  }

  const current = path.findIndex((p) => !p.done);
  return (
    <Screen footer={<Primary onClick={() => { setLeaving(true); window.setTimeout(onEnter, 520); }} disabled={leaving} arrow>Entrar en BiBuru</Primary>}>
      {leaving && <span className="ob-expand" aria-hidden />}
      <div className="ob-piece relative mx-auto w-full max-w-[21rem] -rotate-[4deg] overflow-hidden rounded-[26px] p-5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_28px_50px_-20px_rgb(25_81_252/0.75)]" style={{ background: "var(--ob-blue)" }}>
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgb(255_255_255/0.3),transparent_45%)]" />
        <p className="relative font-display text-lg lowercase">biburu</p>
        <p className="relative mt-6 truncate font-display text-[1.7rem] leading-none">{[nick, bizName].filter(Boolean).join(" · ") || "Tu espacio"}</p>
        <div className="relative mt-3 flex gap-5 text-[0.7rem] text-white/80">
          <span>Desde<br /><b className="num text-sm text-white">{formatDate(today)}</b></span>
          {goalText && <span>Objetivo<br /><b className="text-sm text-white">{goalText}</b></span>}
          <span>Racha<br /><b className="text-sm text-white">1 día</b></span>
        </div>
        <div className="absolute -top-3 -right-4"><Buru size={96} /></div>
      </div>
      <h1 className="mt-5 text-center font-display text-[1.9rem] leading-[1.05]">Bienvenido a tu <Hl>segundo cerebro</Hl></h1>
      <p className="mt-1 text-center text-sm text-muted">Tu camino con Buru: {path.length} pasos. {current >= 0 ? `Vas por el ${current + 1}.` : "¡Todos hechos!"}</p>
      <StepsMap path={path} current={current} />
    </Screen>
  );
}

/** Mapa de pasos (095): de abajo (hecho, en verde) a arriba (por llegar, con candado); Buru en el actual. */
function StepsMap({ path, current }: { path: { label: string; done: boolean }[]; current: number }) {
  const rows = path.map((p, i) => ({ ...p, i, x: i % 2 === 0 ? 16 : 84 })).reverse();
  const H = 80;
  const y = (k: number) => k * H + 26;
  const d = rows.map((r, k) => `${k === 0 ? "M" : "L"}${r.x} ${y(k)}`).join(" ");
  return (
    <div className="relative mt-4" style={{ height: rows.length * H + 10 }}>
      <svg viewBox={`0 0 100 ${rows.length * H + 10}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
        <path d={d} fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeDasharray="3 7" strokeLinecap="round" opacity="0.55" vectorEffect="non-scaling-stroke" />
      </svg>
      {rows.map((r, k) => {
        const isNow = r.i === current;
        return (
          <div key={r.label} className="ob-piece absolute -ml-[22px] size-11" style={{ left: `${r.x}%`, top: y(k) - 22, "--i": rows.length - k } as React.CSSProperties}>
            <span className={cn("relative flex size-11 items-center justify-center rounded-full", r.done ? "bg-[#0b8a63] text-white" : isNow ? "key-primary text-white shadow-[0_0_0_6px_color-mix(in_oklab,var(--color-accent)_25%,transparent)]" : "border border-border bg-surface text-muted")}>
              {r.done ? <Check className="size-5" aria-hidden /> : isNow ? <span className="font-display">{r.i + 1}</span> : <Lock className="size-4" aria-hidden />}
            </span>
            {isNow && <span className="absolute -top-11 left-1/2 -ml-5"><Buru size={40} /></span>}
            <span className={cn("absolute top-1/2 w-[12.5rem] max-w-[60vw] -translate-y-1/2 rounded-2xl border border-border bg-surface px-3 py-2 text-[0.8rem] leading-tight", r.x < 50 ? "left-14" : "right-14 text-right", r.done ? "text-muted line-through" : isNow ? "font-semibold" : "text-muted")}>{r.label}</span>
          </div>
        );
      })}
    </div>
  );
}
