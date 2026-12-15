"use client";

import { CalendarDays, Check, Mail, PenLine } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/dates";
import type { StartPoint } from "@/lib/onboarding/catalog";
import { letterDate } from "@/lib/onboarding/plan";
import { cn } from "@/lib/utils";
import { Ghost, Hl, Primary, Screen, Title } from "./ui";

/** Compromiso: el acuerdo firmado (082, firma con luz 063), la racha de la primera semana (083) y la carta al futuro (085). */
export function PromiseStep({ nick, start, bizName, hasSales, goalText, today, letter, setLetter, onSigned, onStreak, onDone }: {
  nick: string; start?: StartPoint | null; bizName: string | null; hasSales: boolean; goalText: string | null; today: string;
  letter: string; setLetter: (v: string) => void; onSigned: () => void; onStreak: (on: boolean) => void; onDone: () => void;
}) {
  const [phase, setPhase] = useState<"sign" | "streak" | "letter">("sign");
  if (phase === "sign") return <Contract nick={nick} start={start ?? null} bizName={bizName} hasSales={hasSales} today={today} onDone={() => { onSigned(); setPhase("streak"); }} />;
  if (phase === "streak") return <Streak today={today} onDone={(on) => { onStreak(on); setPhase("letter"); }} />;
  return <Letter nick={nick} bizName={bizName} goalText={goalText} today={today} letter={letter} setLetter={setLetter} onDone={onDone} />;
}

function Contract({ nick, start, bizName, hasSales, today, onDone }: { nick: string; start: StartPoint | null; bizName: string | null; hasSales: boolean; today: string; onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);
  const [glow, setGlow] = useState(0);
  // Lo que promete depende de dónde parte: quien empieza de cero se compromete con su ruta; quien crea, con un ritmo que aguante.
  const items = [
    bizName && hasSales ? `Apuntaré cada pedido y cada gasto de ${bizName}, aunque sea pequeño.` : start === "create" ? "Apuntaré cada idea de vídeo en cuanto se me ocurra." : "Apuntaré lo que se me ocurra en cuanto se me ocurra.",
    start === "zero" ? "Haré una misión de mi ruta cada semana, aunque sea pequeña." : "Miraré mis números y mi semana cada lunes, 5 minutos.",
    hasSales ? "Cobraré lo que me deben antes de fin de mes." : start === "create" ? "Publicaré a un ritmo que pueda aguantar, sin quemarme." : "Haré primero lo importante de cada día.",
  ];
  const [checks, setChecks] = useState([true, true, false]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const r = c.getBoundingClientRect();
    c.width = r.width * dpr; c.height = r.height * dpr;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = getComputedStyle(c).color || "#0a1a4a";
    ctx.shadowColor = "rgb(92 155 255 / 0.85)"; ctx.shadowBlur = 6; // firma con luz (063)
  }, []);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  }
  function clear() {
    const c = canvas.current; const ctx = c?.getContext("2d");
    if (c && ctx) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore(); }
    setSigned(false);
  }

  return (
    <Screen footer={<>
      <Primary onClick={onDone} disabled={!signed}><PenLine className="size-5" aria-hidden />{signed ? "Firmar acuerdo" : "Firma con el dedo para seguir"}</Primary>
      {signed && <Ghost onClick={clear}>Borrar firma</Ghost>}
    </>}>
      <Title align="left">Firmamos un <Hl>acuerdo</Hl></Title>
      <div className="mt-5 rounded-[24px] border border-border bg-surface p-5">
        <p className="num text-xs text-muted">{formatDate(today)}</p>
        <h2 className="mt-1 font-display text-[1.45rem] leading-tight">Acuerdo entre {nick || "tú"} y Buru</h2>
        <ul className="mt-3 flex flex-col gap-2.5">
          {items.map((t, i) => (
            <li key={t}>
              <button type="button" role="checkbox" aria-checked={checks[i]} onClick={() => setChecks((c) => c.map((x, k) => (k === i ? !x : x)))} className="flex min-h-11 w-full items-start gap-3 text-left text-[0.95rem] leading-snug">
                <span className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2", checks[i] ? "border-transparent bg-accent text-white" : "border-[var(--color-contour)]")}>{checks[i] && <Check className="ob-check size-4" strokeWidth={3} aria-hidden />}</span>
                {t}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">A cambio, Buru me avisa solo de lo importante y no pierde nada.</p>
        <div className="mt-4 grid grid-cols-[1fr_6rem] gap-4">
          <div className="relative">
            <canvas ref={canvas} aria-label="Dibuja tu firma aquí" className="h-24 w-full touch-none text-foreground"
              onPointerDown={(e) => { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); const ctx = e.currentTarget.getContext("2d"); const [x, y] = pos(e); ctx?.beginPath(); ctx?.moveTo(x, y); }}
              onPointerMove={(e) => { if (!drawing.current) return; const ctx = e.currentTarget.getContext("2d"); const [x, y] = pos(e); ctx?.lineTo(x, y); ctx?.stroke(); if (!signed) setSigned(true); }}
              onPointerUp={() => { drawing.current = false; setGlow((g) => g + 1); }}
              onPointerCancel={() => { drawing.current = false; }} />
            {!signed && <p className="pointer-events-none absolute inset-x-0 top-8 text-center text-sm text-muted">Firma aquí</p>}
            {glow > 0 && <span key={glow} className="ob-glow pointer-events-none absolute inset-0 rounded-xl bg-[radial-gradient(closest-side,rgb(92_155_255/0.25),transparent)]" aria-hidden />}
            <p className="border-t border-[var(--color-contour)] pt-1 text-xs text-muted">{nick || "Tú"}</p>
          </div>
          <div className="flex flex-col justify-end">
            <Image src="/brand/buru-128.webp" alt="" width={56} height={56} className="mx-auto mb-1 size-14" />
            <p className="border-t border-[var(--color-contour)] pt-1 text-xs text-muted">Buru</p>
          </div>
        </div>
      </div>
    </Screen>
  );
}

const DAYS = ["L", "M", "X", "J", "V", "S", "D"];

/**
 * La racha es REAL (src/lib/ruta/streak.ts): terminar la bienvenida hace la primera misión de la Ruta y hoy cuenta como día 1.
 * «Sin rachas, gracias» apaga el aviso de racha en peligro (la racha se sigue contando en /ruta).
 */
function Streak({ today, onDone }: { today: string; onDone: (on: boolean) => void }) {
  const dow = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  return (
    <Screen footer={<><Primary onClick={() => onDone(true)}>Me comprometo a no romperla</Primary><Ghost onClick={() => onDone(false)}>Sin rachas, gracias</Ghost></>}>
      <div className="relative mx-auto mt-4 h-40 w-32" aria-hidden>
        <svg viewBox="0 0 120 150" className="ob-flame absolute inset-0 size-full drop-shadow-[0_18px_30px_rgb(25_81_252/0.55)]">
          <defs>
            <linearGradient id="ob-flame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fd2ff" /><stop offset="0.55" stopColor="#3781fc" /><stop offset="1" stopColor="#1440d0" /></linearGradient>
          </defs>
          <path d="M62 4c6 26 34 40 40 72 6 34-16 66-42 66S14 116 16 86c2-20 14-30 20-44 4 14 10 20 16 22-4-20 0-42 10-60z" fill="url(#ob-flame)" stroke="rgb(255 255 255 / 0.7)" strokeWidth="2" />
          <path d="M40 40c-6 10-14 20-14 36" fill="none" stroke="rgb(255 255 255 / 0.65)" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <span className="absolute inset-x-0 bottom-6 text-center font-display text-[3.2rem] leading-none text-white">1</span>
      </div>
      <div className="mt-4"><Title sub="Cuenta cada día que apuntes algo (un pedido, un gasto, una nota) o hagas una misión de tu ruta. Hoy ya cuenta. Un día perdido por semana no la rompe.">Empieza tu <Hl>racha</Hl></Title></div>
      <div className="mt-6 flex justify-between rounded-[22px] border border-border bg-surface px-3 py-3">
        {DAYS.map((d, i) => (
          <span key={d} className="flex flex-col items-center gap-1.5 text-xs text-muted">
            <span className={cn("flex size-9 items-center justify-center rounded-full", i === dow ? "key-primary text-white" : i < dow ? "opacity-30" : "border border-dashed border-[var(--color-contour)]")}>{i === dow && <Check className="ob-check size-4" aria-hidden />}</span>
            {d}
          </span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[7, 30, 100].map((n, i) => (
          <div key={n} className="ob-piece rounded-2xl border border-border bg-surface py-3 text-center" style={{ "--i": i } as React.CSSProperties}>
            <Image src="/brand/buru-128.webp" alt="" width={28} height={28} className={cn("mx-auto size-7", i > 0 && "opacity-50 grayscale")} />
            <p className="mt-1 font-display text-2xl tabular-nums">{n}</p><p className="text-xs text-muted">días</p>
          </div>
        ))}
      </div>
    </Screen>
  );
}

function Letter({ nick, bizName, goalText, today, letter, setLetter, onDone }: { nick: string; bizName: string | null; goalText: string | null; today: string; letter: string; setLetter: (v: string) => void; onDone: () => void }) {
  const [sealing, setSealing] = useState(false);
  const back = letterDate(today);
  const hint = bizName && goalText ? `Si estás leyendo esto, espero que ${bizName} ya esté en ${goalText.toLowerCase()} y que…` : "Si estás leyendo esto, espero que ya hayas…";
  const has = letter.trim().length > 0;
  return (
    <Screen footer={<>
      <Primary onClick={() => { if (!has) return onDone(); setSealing(true); window.setTimeout(onDone, 650); }} disabled={sealing}><Mail className="size-5" aria-hidden />{has ? "Cerrar el sobre" : "Seguir sin carta"}</Primary>
      {has && <Ghost onClick={() => { setLetter(""); onDone(); }}>Saltar</Ghost>}
    </>}>
      <Title align="left">Una carta para <Hl>dentro de 3 meses</Hl></Title>
      <div className={cn("relative z-[1] mt-5 -rotate-1 rounded-[22px] border border-border bg-surface p-4", sealing && "ob-seal")}>
        <p className="num text-xs text-muted">Para: {nick || "mí"}, {formatDate(back)}</p>
        <textarea value={letter} onChange={(e) => setLetter(e.target.value.slice(0, 1000))} rows={5} placeholder={hint} aria-label="Tu carta"
          className="mt-2 w-full resize-none bg-transparent font-display text-[1.15rem] leading-snug outline-none placeholder:text-muted/70" />
        <p className="text-right text-xs text-muted">{nick || "Yo"}, {formatDate(today)}</p>
      </div>
      <svg viewBox="0 0 320 120" className="-mt-4 h-24 w-full" aria-hidden>
        <rect x="14" y="8" width="292" height="104" rx="14" fill="var(--glass-fill-strong)" stroke="var(--glass-line)" strokeWidth="1.5" />
        <path d="M18 14l142 62 142-62" fill="none" stroke="var(--color-contour)" strokeWidth="1.5" />
      </svg>
      <p className="mt-3 flex items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-sm"><CalendarDays className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden /><span>Buru te la devolverá el <b>{formatDate(back)}</b> como una tarea, con tu carta dentro.</span></p>
    </Screen>
  );
}
