"use client";

import { ArrowRight, Check, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { STATEMENTS, type StatementId } from "@/lib/onboarding/catalog";
import type { Chapter } from "@/lib/onboarding/plan";
import { cn } from "@/lib/utils";
import { Buru } from "./buru";
import { Hl, Primary, Screen, Title } from "./ui";

/**
 * «¿Te identificas?»: un montón de cartas con botones grandes No / Sí (026) que también se arrastran con el dedo (027):
 * al arrastrar aparece el sello y el filo se enciende; al soltar, la carta sale volando y la de detrás avanza (058).
 */
export function StatementsStep({ value, onChange, onDone }: { value: Partial<Record<StatementId, boolean>>; onChange: (v: Partial<Record<StatementId, boolean>>) => void; onDone: () => void }) {
  const [i, setI] = useState(() => Math.min(STATEMENTS.length - 1, STATEMENTS.findIndex((s) => value[s.id] === undefined) < 0 ? 0 : STATEMENTS.findIndex((s) => value[s.id] === undefined)));
  const [dx, setDx] = useState(0);
  const [leaving, setLeaving] = useState<"yes" | "no" | null>(null);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const s = STATEMENTS[i];
  const left = STATEMENTS.length - i;

  function answer(yes: boolean) {
    if (leaving) return;
    setLeaving(yes ? "yes" : "no");
    window.setTimeout(() => {
      onChange({ ...value, [s.id]: yes });
      setLeaving(null); setDx(0);
      if (i < STATEMENTS.length - 1) setI(i + 1); else onDone();
    }, 340);
  }

  const lean = Math.max(-1, Math.min(1, dx / 110));
  return (
    <Screen footer={
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-start justify-center gap-12">
          <button type="button" onClick={() => answer(false)} className="flex flex-col items-center gap-1.5 text-sm font-semibold">
            <span className="flex size-[4.5rem] items-center justify-center rounded-full border border-border bg-surface text-bad active:scale-95"><X className="size-8" aria-hidden /></span>No
          </button>
          <button type="button" onClick={() => answer(true)} className="flex flex-col items-center gap-1.5 text-sm font-semibold">
            <span className="key-primary flex size-[4.5rem] items-center justify-center rounded-full text-white active:scale-95"><Check className="size-8" aria-hidden /></span>Sí, me pasa
          </button>
        </div>
        <p className="text-xs text-muted">o desliza la carta</p>
      </div>
    }>
      <Title>¿Te <Hl>identificas</Hl>?</Title>
      <div className="relative mx-auto mt-7 h-[19rem] w-full max-w-[21rem]">
        {left > 2 && <div className="absolute inset-0 translate-y-4 scale-[0.92] -rotate-3 rounded-[28px] border border-border bg-surface opacity-60" aria-hidden />}
        {left > 1 && <div key={`b${i}`} className="ob-card-up absolute inset-0 translate-y-2 scale-[0.96] rotate-2 rounded-[28px] border border-border bg-surface opacity-80" aria-hidden />}
        <div key={s.id}
          className={cn("ob-card-up absolute inset-0 flex touch-pan-y flex-col justify-between overflow-hidden rounded-[28px] border border-border bg-surface p-6 select-none",
            leaving === "yes" && "ob-fly-yes", leaving === "no" && "ob-fly-no")}
          style={leaving ? undefined : { transform: `translateX(${dx}px) rotate(${dx / 22}deg)`, transition: dragging ? "none" : "transform 280ms var(--ob-spring)" }}
          onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; setDragging(true); e.currentTarget.setPointerCapture?.(e.pointerId); }}
          onPointerMove={(e) => { if (start.current) setDx(e.clientX - start.current.x); }}
          onPointerUp={() => { start.current = null; setDragging(false); if (Math.abs(dx) > 90) answer(dx > 0); else setDx(0); }}
          onPointerCancel={() => { start.current = null; setDragging(false); setDx(0); }}>
          <span aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,rgb(255_255_255/0.5),rgb(160_235_255/0.35))] dark:bg-[linear-gradient(160deg,rgb(255_255_255/0.04),rgb(92_200_255/0.12))]" />
          <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[28px]" style={{ boxShadow: `inset 0 0 0 2px ${lean > 0 ? "var(--good)" : "var(--bad)"}`, opacity: Math.abs(lean) }} />
          <span className="num relative text-sm text-muted">{i + 1} de {STATEMENTS.length}</span>
          <span aria-hidden className={cn("absolute top-6 rounded-xl border-2 px-3 py-1 font-display text-xl", lean > 0 ? "left-6 -rotate-6 border-good text-good" : "right-6 rotate-6 border-bad text-bad")} style={{ opacity: Math.abs(lean) }}>
            {lean > 0 ? "Sí, me pasa" : "No"}
          </span>
          <p className="relative font-display text-[1.65rem] leading-[1.15]">«{s.text}»</p>
          <Image src="/brand/buru-128.webp" alt="" width={44} height={44} className="relative size-11 self-end" />
        </div>
      </div>
    </Screen>
  );
}

const FIT = [{ x: "-60px", y: "-30px", r: "-9deg" }, { x: "50px", y: "20px", r: "7deg" }, { x: "-40px", y: "40px", r: "5deg" }, { x: "60px", y: "-20px", r: "-6deg" }, { x: "0", y: "50px", r: "4deg" }];

/** «Ya te entiendo»: lo que ha dicho vuelve convertido en soluciones (030); las filas llegan girando y encajan (079). */
export function UnderstandStep({ nick, rows, onNext }: { nick: string; rows: { said: string; fix: string }[]; onNext: () => void }) {
  return (
    <Screen footer={<Primary onClick={onNext} arrow>Vamos a arreglarlo</Primary>}>
      <div className="flex items-center gap-4">
        <Buru size={96} mood="surprise" />
        <h1 className="font-display text-[2rem] leading-[1.05]">Ya te <span className="whitespace-nowrap"><Hl>entiendo</Hl>{nick ? "," : ""}</span>{nick ? ` ${nick}` : ""}</h1>
      </div>
      <div className="mt-6 grid grid-cols-[1fr_1.2rem_1fr] gap-x-2 px-1 text-xs text-muted"><span>Me has dicho</span><span /><span>Lo arreglamos así</span></div>
      <ul className="mt-2 flex flex-col gap-2.5">
        {rows.map((r, k) => {
          const f = FIT[k % FIT.length];
          return (
            <li key={r.said} className="ob-fit grid min-h-16 grid-cols-[1fr_1.2rem_1fr] items-center gap-x-2 rounded-2xl border border-border bg-surface px-4 py-3"
              style={{ "--x": f.x, "--y": f.y, "--r": f.r, "--i": k } as React.CSSProperties}>
              <span className="text-[0.9rem] text-muted">{r.said}</span>
              <ArrowRight className="size-4 text-accent" aria-hidden />
              <span className="text-[0.95rem] font-semibold">{r.fix}</span>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}

const ORDINAL = ["Primera", "Segunda", "Tercera"];

/** Pausa de capítulo en Noche (032): el índice con lo hecho tachado en verde y Buru acompañando el actual. «Parte 2 de 3» (077). */
export function ChapterStep({ chapters, current, onNext }: { chapters: Chapter[]; current: number; onNext: () => void }) {
  const done = current - 1;
  const sub = chapters[current]?.id === "business" ? "Ya sé quién eres. Ahora vamos a por tu negocio." : current > 1 ? "Tu negocio ya tiene forma. Ahora, cómo y cuándo te aviso." : "Ya sé quién eres. Ahora, cómo y cuándo te aviso.";
  return (
    <Screen bare footer={<Primary onClick={onNext} arrow>Empezar la parte {current + 1}</Primary>}>
      <p className="num text-sm text-muted">Parte <span className="ob-flip">{current + 1}</span> de {chapters.length}</p>
      <h1 className="mt-3 font-display text-[2.6rem] leading-[1.02]">{ORDINAL[done] ?? "Una"} parte, <span className="text-[#86abff]">hecha</span>.</h1>
      <p className="mt-3 text-muted">{sub}</p>
      <ol className="mt-8 flex flex-col gap-3">
        {chapters.map((c, k) => {
          const isDone = k < current, isNow = k === current;
          return (
            <li key={c.id} className={cn("ob-piece ob-night-card flex min-h-20 items-center gap-4 rounded-[22px] px-4 py-3", isNow && "shadow-[inset_0_0_0_1.5px_#5cc8ff,0_0_32px_-8px_rgb(92_200_255/0.6)]", !isDone && !isNow && "opacity-45")}
              style={{ "--i": k } as React.CSSProperties}>
              <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full font-display text-lg", isDone ? "bg-[#0b8a63] text-white" : isNow ? "key-primary text-white" : "border border-white/20")}>
                {isDone ? <Check className="size-5" aria-hidden /> : k + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block font-display text-lg", isDone && "text-muted")}>{c.label}</span>
                <span className="block text-[0.8rem] text-muted">{c.hint}</span>
              </span>
              {isNow && <Buru size={56} />}
            </li>
          );
        })}
      </ol>
    </Screen>
  );
}
