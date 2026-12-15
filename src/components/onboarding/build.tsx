"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Buru, Thinking } from "./buru";
import { Primary, Tick } from "./ui";

export type Layer = { icon: LucideIcon; title: string; sub: string; doing: string };
type Result = { ok: true; created: string[] } | { ok: false; error: string };

/**
 * «Encajando las piezas» (080, Noche): cada parte de BiBuru cae como una capa de cristal y encaja encima de la anterior;
 * su círculo se llena con muelle al quedar hecha (062). Se crea todo de verdad mientras tanto (mín. ~4 s para que se lea).
 */
export function BuildStep({ layers, run, onDone }: { layers: Layer[]; run: () => Promise<Result>; onDone: (created: string[]) => void }) {
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const runRef = useRef(run);
  const doneRef = useRef(onDone);
  const callRef = useRef<{ attempt: number; p: Promise<Result> } | null>(null);
  useEffect(() => { runRef.current = run; doneRef.current = onDone; });

  useEffect(() => {
    let alive = true;
    // Una sola llamada por intento, aunque el efecto se monte dos veces (modo estricto): la segunda reutiliza la promesa.
    if (!callRef.current || callRef.current.attempt !== attempt) callRef.current = { attempt, p: runRef.current() };
    callRef.current.p.then((r) => alive && setResult(r), () => alive && setResult({ ok: false, error: "Sin conexión. Inténtalo otra vez." }));
    const t = window.setInterval(() => setTick((k) => k + 1), 800);
    return () => { alive = false; window.clearInterval(t); };
  }, [attempt]);

  const shown = Math.min(layers.length, tick + 1);
  const done = Math.min(layers.length - (result?.ok ? 0 : 1), tick);
  const finished = tick >= layers.length && result?.ok;
  useEffect(() => { if (finished && result?.ok) { const t = window.setTimeout(() => doneRef.current(result.created), 700); return () => window.clearTimeout(t); } }, [finished, result]);
  const now = layers[Math.min(done, layers.length - 1)];

  return (
    <div className="flex flex-1 flex-col items-center pt-12 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center">
      <h1 className="font-display text-[2rem] leading-[1.05]">Encajando las <span className="text-[#86abff]">piezas</span></h1>
      <p className="mt-2 text-muted">Cada pieza es una parte de BiBuru que vas a usar.</p>
      <ol className="mt-10 flex w-full flex-col [perspective:900px]" aria-live="polite">
        {layers.slice(0, shown).map((l, k) => {
          const ok = k < done;
          return (
            <li key={l.title} className={cn("ob-layer ob-night-card relative flex min-h-[4.6rem] items-center gap-3 rounded-[22px] px-4 py-3 text-left", k > 0 && "-mt-5")}
              style={{ zIndex: k, marginInline: `${Math.max(0, (layers.length - 1 - k) * 6)}px` }}>
              <l.icon className="size-5 shrink-0 text-[#86abff]" aria-hidden />
              <span className="min-w-0 flex-1"><span className="block font-display text-lg">{l.title}</span><span className="block truncate text-[0.78rem] text-muted">{l.sub}</span></span>
              <span className="relative flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-white/30">
                {ok ? <span className="ob-fill absolute -inset-0.5 flex items-center justify-center rounded-full bg-[#0b8a63] text-white"><Tick /></span> : <span className="ob-spin size-3.5 rounded-full border-2 border-[#86abff] border-t-transparent" aria-hidden />}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="mt-auto flex flex-col items-center gap-3 pt-8">
        <Buru size={84} mood="think" />
        <Thinking />
        <p className="num text-sm text-muted">{Math.min(done + 1, layers.length)} de {layers.length} · {now?.doing}</p>
      </div>
      {result && !result.ok && (
        <div className="mt-4 flex w-full flex-col gap-2" role="alert">
          <p className="text-sm text-bad">{result.error}</p>
          <Primary onClick={() => { setResult(null); setTick(0); setAttempt((a) => a + 1); }}>Reintentar</Primary>
        </div>
      )}
    </div>
  );
}
