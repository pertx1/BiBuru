"use client";

import "./learn.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Heart, RotateCcw, Target, X, Zap } from "lucide-react";
import { answerExercise, completeLesson, completeReview, type LessonResult } from "@/app/(app)/aprender/actions";
import { Buru } from "@/components/brand/buru";
import { Flame } from "@/components/ruta/streak-card";
import { correctText, HEART_REFILL_MS, isCorrect, seededShuffle, shuffleNotSame, type Answer, type HeartsInfo } from "@/lib/learn/engine";
import { HeartsBadge } from "./hearts";
import { OutOfHearts } from "./out-of-hearts";
import type { Exercise, MatchEx, OrderEx } from "@/lib/learn/types";
import { cn } from "@/lib/utils";

type Feedback = { ok: boolean; ex: Exercise; again: boolean; lostHeart: boolean };
type MatchAnswer = [string, string][];

/**
 * Lección a pantalla completa (encima de la barra inferior): barra de progreso arriba, una idea por pantalla y botón grande
 * abajo. Al acertar, el check salta con chispas; al fallar, Buru explica, el ejercicio vuelve al final y se pierde una vida
 * (el corazón de arriba late y sale «−1»). Corrige al instante aquí y avisa al servidor (`answerExercise`), que vuelve a
 * corregir y resta la vida de verdad: el número que manda es el suyo. Con 0 vidas, «Te has quedado sin vidas».
 * Al terminar guarda (Server Action) y enseña XP, precisión y racha.
 * `mode="review"`: repaso espaciado (o práctica para ganar una vida): los fallos no quitan vidas.
 */
export function LessonPlayer({ mode, lessonId, title, exercises, hearts: heartsInit }: { mode: "lesson" | "review"; lessonId?: string; title: string; exercises: Exercise[]; hearts?: HeartsInfo }) {
  const router = useRouter();
  const [queue, setQueue] = useState<number[]>(() => exercises.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [solved, setSolved] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [result, setResult] = useState<LessonResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [hearts, setHearts] = useState<HeartsInfo | null>(heartsInit ?? null);
  const [lost, setLost] = useState(0);
  const [out, setOut] = useState(false);
  const mistakes = useRef(new Set<string>());
  const firstTry = useRef(new Map<string, boolean>());
  const contRef = useRef<HTMLButtonElement>(null);

  const ex = exercises[queue[pos]];
  const total = exercises.length;
  const finished = pos >= queue.length;

  useEffect(() => { if (feedback) contRef.current?.focus(); }, [feedback]);

  async function save() {
    setSaving(true);
    const r = mode === "lesson" && lessonId
      ? await completeLesson({ lessonId, mistakes: [...mistakes.current] }).catch(() => null)
      : await completeReview({ results: [...firstTry.current].map(([id, ok]) => ({ id, ok })) }).catch(() => null);
    if (r && !r.ok && r.noHearts) { setHearts((h) => h && { ...h, hearts: 0 }); setOut(true); setSaving(false); return; }
    if (r?.ok && r.hearts) setHearts(r.hearts);
    setResult(r ?? { ok: false, error: "No se pudo guardar. Revisa la conexión y vuelve a intentarlo." });
    setSaving(false);
  }

  /** Fallo en una lección con vidas limitadas: resta una ya (optimista) y el servidor confirma el número. */
  function loseHeart(a: Answer | MatchAnswer) {
    if (mode !== "lesson" || !lessonId || !hearts || hearts.unlimited) return false;
    setHearts((h) => h && { ...h, hearts: Math.max(0, h.hearts - 1), msToNext: h.msToNext ?? HEART_REFILL_MS });
    setLost((n) => n + 1);
    void answerExercise({ lessonId, exerciseId: ex.id, answer: a }).then((r) => { if (r.ok) setHearts(r.hearts); }).catch(() => {});
    return true;
  }

  function judge(ok: boolean, requeue: boolean, a: Answer | MatchAnswer | null = answer) {
    if (!firstTry.current.has(ex.id)) firstTry.current.set(ex.id, ok);
    let lostHeart = false;
    if (ok) setSolved((s) => s + 1);
    else {
      mistakes.current.add(ex.id);
      // Emparejar también vuelve al final (como el resto) para que una vida perdida no deje la lección a medias.
      setQueue((q) => [...q, queue[pos]]);
      lostHeart = a !== null && loseHeart(a);
    }
    setFeedback({ ok, ex, again: !ok && requeue, lostHeart });
  }

  function check() {
    if (answer === null || feedback) return;
    judge(isCorrect(ex, answer), true);
  }

  function next() {
    setFeedback(null);
    setAnswer(null);
    if (hearts && !hearts.unlimited && hearts.hearts <= 0 && mode === "lesson") { setPos((n) => n + 1); setOut(true); return; }
    const n = pos + 1;
    setPos(n);
    if (n >= queue.length) void save();
  }

  if (out) {
    return (
      <div className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-[var(--background)] px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))]" role="dialog" aria-modal="true" aria-label="Sin vidas">
        <div className="my-auto"><OutOfHearts msToNext={hearts?.msToNext ?? null} onRefilled={() => { setHearts((h) => h && { ...h, hearts: Math.max(1, h.hearts), msToNext: null }); setOut(false); if (pos >= queue.length) void save(); }} /></div>
      </div>
    );
  }

  if (finished) return <Finish mode={mode} result={result} saving={saving} retry={save} onDone={() => { router.push("/aprender"); router.refresh(); }} />;

  const ready = answer !== null && (ex.kind !== "calc" || String(answer).trim() !== "") && (ex.kind !== "order" || (answer as string[]).length === ex.steps.length);

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-[var(--background)] pt-safe" role="dialog" aria-modal="true" aria-label={title}>
      {/* Barra de arriba: cerrar + progreso */}
      <div className="mx-auto flex w-full max-w-xl items-center gap-3 px-4 py-3">
        <Link href="/aprender" aria-label="Salir de la lección" className="press -ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-foreground">
          <X className="size-6" strokeWidth={1.75} aria-hidden />
        </Link>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-fill-strong" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={solved} aria-label="Progreso de la lección">
          <div className="ln-bar key-primary h-full w-full rounded-full" style={{ transform: `scaleX(${Math.max(0.02, solved / total)})` }} />
        </div>
        {hearts
          ? <HeartsBadge hearts={hearts} lost={lost} className="shrink-0 border-0 bg-transparent px-1" />
          : <span className="num w-12 shrink-0 text-right text-sm text-muted">{solved}/{total}</span>}
      </div>

      <form className="flex min-h-0 flex-1 flex-col" onSubmit={(e) => { e.preventDefault(); if (feedback) next(); else check(); }}>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          <div key={pos} className={cn("mx-auto w-full max-w-xl pt-2", feedback && !feedback.ok && "ln-shake")}>
            {pos >= total && <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-fill px-3 py-1 text-xs font-semibold text-muted"><RotateCcw className="size-3.5" aria-hidden /> Repaso de un fallo</p>}
            <ExerciseView key={`${ex.id}-${pos}`} ex={ex} value={answer} onChange={setAnswer} locked={!!feedback} onMatchDone={(ok, wrong) => judge(ok, true, wrong)} />
          </div>
        </div>

        {/* Pie: comprobar o el panel con la respuesta */}
        {feedback ? (
          <div role="status" aria-live="polite" className={cn("ln-panel border-t px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4", feedback.ok ? "border-good/40 bg-good-soft" : "border-bad/30 bg-[color-mix(in_oklab,var(--bad)_12%,var(--background))]")}>
            <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
              <div className="flex items-start gap-3">
                {feedback.ok ? (
                  <span className="relative flex size-12 shrink-0 items-center justify-center">
                    <span className="ln-pop flex size-12 items-center justify-center rounded-full bg-good text-white"><Check className="size-7" strokeWidth={3} aria-hidden /></span>
                    {[0, 60, 120, 180, 240, 300].map((a) => <i key={a} className="ln-spark" style={{ "--a": `${a}deg` } as React.CSSProperties} aria-hidden />)}
                  </span>
                ) : <Buru size={56} mood="think" glow={false} />}
                <div className="min-w-0 flex-1">
                  <p className={cn("font-display text-xl leading-tight", feedback.ok ? "text-good" : "text-bad")}>{feedback.ok ? "¡Bien!" : feedback.ex.kind === "match" ? "Casi: algún par no era" : "Casi"}</p>
                  {!feedback.ok && feedback.ex.kind !== "match" && <p className="mt-1 text-sm"><span className="font-semibold">Respuesta: </span>{correctText(feedback.ex)}</p>}
                  <p className="mt-1 text-sm text-foreground/85">{feedback.ex.explain}</p>
                  {feedback.again && <p className="mt-1 text-xs font-semibold text-muted">Lo repasamos al final de la lección.{feedback.lostHeart && <>{" · "}<span className="inline-flex items-center gap-1 align-middle"><Heart className="size-3 fill-current text-[var(--bad)]" aria-hidden />−1 vida</span></>}</p>}
                </div>
              </div>
              <button ref={contRef} type="submit" className={cn("press min-h-12 w-full rounded-full text-base font-bold text-white", feedback.ok ? "bg-good" : "key-primary")}>
                {feedback.ok ? "Continuar" : "Entendido"}
              </button>
            </div>
          </div>
        ) : (
          <div className="border-t border-border px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
            <div className="mx-auto w-full max-w-xl">
              {ex.kind === "match"
                ? <p className="min-h-12 text-center text-sm leading-[3rem] text-muted">Toca una palabra y luego su pareja.</p>
                : <button type="submit" disabled={!ready} className="key-primary press min-h-12 w-full rounded-full text-base font-bold disabled:opacity-45">Comprobar</button>}
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

// ------------------------------------------------------------------ ejercicios
function ExerciseView({ ex, value, onChange, locked, onMatchDone }: { ex: Exercise; value: Answer | null; onChange: (a: Answer) => void; locked: boolean; onMatchDone: (ok: boolean, wrong: MatchAnswer) => void }) {
  switch (ex.kind) {
    case "choice":
      return <><Kicker>Elige la respuesta</Kicker><Prompt>{ex.prompt}</Prompt><Options ex={ex} options={ex.options} value={value} onChange={onChange} locked={locked} /></>;
    case "scenario":
      return (
        <>
          <Kicker>¿Qué harías?</Kicker>
          <div className="mt-2 flex items-start gap-3">
            <Buru size={52} mood="breathe" glow={false} />
            <p className="buru-bubble flex-1 rounded-2xl border border-border bg-surface p-3 text-[15px] leading-snug">{ex.scenario}</p>
          </div>
          <Prompt>{ex.question}</Prompt>
          <Options ex={ex} options={ex.options} value={value} onChange={onChange} locked={locked} />
        </>
      );
    case "fill": {
      const picked = typeof value === "number" ? ex.options[value] : null;
      return (
        <>
          <Kicker>Completa la frase</Kicker>
          <p className="mt-3 font-display text-[1.5rem] leading-snug">
            {ex.before}{" "}
            <span className={cn("inline-block min-w-24 rounded-xl border-b-4 px-2 text-center", picked ? "border-accent bg-accent-soft text-[var(--accent-text)] dark:bg-accent/25" : "border-[var(--color-contour)] text-muted")}>{picked ?? " "}</span>
            {ex.after.startsWith(".") || ex.after.startsWith(",") ? "" : " "}{ex.after}
          </p>
          <Options ex={ex} options={ex.options} value={value} onChange={onChange} locked={locked} chips />
        </>
      );
    }
    case "truefalse":
      return (
        <>
          <Kicker>¿Verdadero o falso?</Kicker>
          <Prompt>{ex.statement}</Prompt>
          <div className="mt-6 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Verdadero o falso">
            {[true, false].map((v) => (
              <button key={String(v)} type="button" role="radio" aria-checked={value === v} disabled={locked} onClick={() => onChange(v)}
                className={cn("ln-opt press min-h-16 rounded-2xl text-lg font-bold", locked && ex.answer === v && "is-good", locked && value === v && ex.answer !== v && "is-bad")}>{v ? "Verdadero" : "Falso"}</button>
            ))}
          </div>
        </>
      );
    case "order": return <OrderView ex={ex} value={(value as string[] | null) ?? []} onChange={onChange} locked={locked} />;
    case "match": return <MatchView ex={ex} locked={locked} onDone={onMatchDone} />;
    case "calc":
      return (
        <>
          <Kicker>Calcula</Kicker>
          <Prompt>{ex.prompt}</Prompt>
          <label className="mt-6 flex items-center gap-2">
            <span className="sr-only">Tu respuesta</span>
            <input inputMode="decimal" autoComplete="off" enterKeyHint="done" disabled={locked} value={typeof value === "string" ? value : ""} onChange={(e) => onChange(e.target.value.slice(0, 20))}
              placeholder="0" className="field-control num min-h-14 w-full rounded-2xl px-4 text-2xl font-semibold" autoFocus />
            {ex.unit && <span className="font-display text-2xl text-muted">{ex.unit}</span>}
          </label>
          {ex.hint && <p className="mt-2 text-sm text-muted">Pista: {ex.hint}</p>}
          <p className="mt-2 text-xs text-muted">Puedes usar coma para los decimales (12,50).</p>
        </>
      );
  }
}

const Kicker = ({ children }: { children: React.ReactNode }) => <p className="text-sm font-semibold text-[var(--accent-text)]">{children}</p>;
const Prompt = ({ children }: { children: React.ReactNode }) => <h2 className="mt-2 text-balance font-display text-[1.5rem] leading-snug">{children}</h2>;

function Options({ ex, options, value, onChange, locked, chips }: { ex: Exercise; options: string[]; value: Answer | null; onChange: (a: Answer) => void; locked: boolean; chips?: boolean }) {
  const order = useMemo(() => seededShuffle(options.map((_, i) => i), ex.id), [options, ex.id]);
  return (
    <div className={cn("mt-6", chips ? "flex flex-wrap gap-2.5" : "flex flex-col gap-3")} role="radiogroup" aria-label="Opciones">
      {order.map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} disabled={locked} onClick={() => onChange(i)}
          className={cn("ln-opt press rounded-2xl text-left text-[16px] font-medium leading-snug", chips ? "min-h-12 px-4 py-2" : "min-h-14 w-full px-4 py-3",
            locked && "answer" in ex && ex.answer === i && "is-good", locked && value === i && "answer" in ex && ex.answer !== i && "is-bad")}>
          {options[i]}
        </button>
      ))}
    </div>
  );
}

function OrderView({ ex, value, onChange, locked }: { ex: OrderEx; value: string[]; onChange: (a: Answer) => void; locked: boolean }) {
  const pool = useMemo(() => shuffleNotSame(ex.steps, ex.id), [ex.steps, ex.id]);
  return (
    <>
      <Kicker>Ordena los pasos</Kicker>
      <Prompt>{ex.prompt}</Prompt>
      <ol className="mt-5 flex min-h-16 flex-col gap-2 rounded-2xl border-2 border-dashed border-[var(--color-contour)] p-2" aria-label="Tu orden">
        {value.length === 0 && <li className="px-2 py-3 text-sm text-muted">Toca los pasos de abajo en orden.</li>}
        {value.map((s, i) => (
          <li key={s}>
            <button type="button" disabled={locked} onClick={() => onChange(value.filter((x) => x !== s))} aria-label={`Quitar paso ${i + 1}: ${s}`}
              className="ln-opt press flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[15px] font-medium" aria-pressed="true">
              <span className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm text-white">{i + 1}</span>{s}
            </button>
          </li>
        ))}
      </ol>
      <ul className="mt-4 flex flex-col gap-2" aria-label="Pasos por colocar">
        {pool.filter((s) => !value.includes(s)).map((s) => (
          <li key={s}>
            <button type="button" disabled={locked} onClick={() => onChange([...value, s])} className="ln-opt press min-h-12 w-full rounded-xl px-3 py-2 text-left text-[15px] font-medium">{s}</button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Emparejar: toca uno de la izquierda y su pareja a la derecha. Un par mal hecho tiembla y cuenta como fallo. */
function MatchView({ ex, locked, onDone }: { ex: MatchEx; locked: boolean; onDone: (ok: boolean, wrong: MatchAnswer) => void }) {
  const left = useMemo(() => seededShuffle(ex.pairs.map((p) => p[0]), `${ex.id}-l`), [ex]);
  const right = useMemo(() => shuffleNotSame(ex.pairs.map((p) => p[1]), `${ex.id}-r`), [ex]);
  const [sel, setSel] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [bad, setBad] = useState<{ l: string; r: string; n: number } | null>(null);
  const errors = useRef<MatchAnswer>([]);
  const match = new Map(ex.pairs);
  const rightDone = new Set([...done].map((l) => match.get(l)!));

  function pickRight(r: string) {
    if (!sel || locked) return;
    if (match.get(sel) === r) {
      const nextDone = new Set(done).add(sel);
      setDone(nextDone); setSel(null);
      if (nextDone.size === ex.pairs.length) onDone(errors.current.length === 0, errors.current);
    } else {
      errors.current.push([sel, r]);
      setBad({ l: sel, r, n: (bad?.n ?? 0) + 1 }); setSel(null);
    }
  }
  const cls = (on: boolean, ok: boolean, wrong: boolean) => cn("ln-opt press min-h-14 w-full rounded-2xl px-3 py-2 text-[15px] font-medium leading-snug", ok && "is-good opacity-60", wrong && "is-bad ln-shake");
  return (
    <>
      <Kicker>Empareja</Kicker>
      <Prompt>{ex.prompt}</Prompt>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <ul className="flex flex-col gap-2.5">
          {left.map((l) => (
            <li key={l}><button type="button" aria-pressed={sel === l} disabled={locked || done.has(l)} onClick={() => { setSel(l); setBad(null); }}
              key={bad?.l === l ? `b${bad.n}` : "a"} className={cls(sel === l, done.has(l), bad?.l === l)}>{l}</button></li>
          ))}
        </ul>
        <ul className="flex flex-col gap-2.5">
          {right.map((r) => (
            <li key={r}><button type="button" disabled={locked || rightDone.has(r)} onClick={() => pickRight(r)}
              key={bad?.r === r ? `b${bad.n}` : "a"} className={cls(false, rightDone.has(r), bad?.r === r)}>{r}</button></li>
          ))}
        </ul>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ final
function Finish({ mode, result, saving, retry, onDone }: { mode: "lesson" | "review"; result: LessonResult | null; saving: boolean; retry: () => void; onDone: () => void }) {
  const ok = result?.ok ? result : null;
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center overflow-y-auto bg-[var(--background)] px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2.5rem,env(safe-area-inset-top))]" role="dialog" aria-modal="true" aria-label="Lección terminada">
      <div className="flex w-full max-w-md flex-1 flex-col items-center justify-center text-center">
        <Buru size={150} mood={saving || !result ? "think" : ok ? "surprise" : "offline"} priority />
        {saving || !result ? <p className="mt-4 font-display text-2xl">Guardando…</p> : ok ? (
          <>
            <h1 className="mt-4 font-display text-[2rem] leading-tight">{mode === "review" ? "¡Repaso hecho!" : "¡Lección completada!"}</h1>
            <div className="mt-6 grid w-full grid-cols-3 gap-2.5">
              <Stat i={0} icon={<Zap className="size-5 fill-current" aria-hidden />} label="XP" value={`+${ok.xp}`} />
              <Stat i={1} icon={<Target className="size-5" aria-hidden />} label="Precisión" value={`${ok.accuracy} %`} />
              <div className="ln-rise flex flex-col items-center rounded-2xl border border-border bg-surface p-3" style={{ "--i": 2 } as React.CSSProperties}>
                <Flame value={ok.streak} dim={ok.streak === 0} className="h-9 w-7 [--flame-num:0.8rem]" />
                <span className="mt-1 text-xs text-muted">Racha</span>
              </div>
            </div>
            <p className="ln-rise mt-4 text-sm text-muted" style={{ "--i": 3 } as React.CSSProperties}>
              {ok.toReview > 0 ? `${ok.toReview} ${ok.toReview === 1 ? "ejercicio irá" : "ejercicios irán"} a tu repaso de mañana.` : "Sin fallos. ¡Buen trabajo!"} Esta semana llevas {ok.weekXp} XP.
            </p>
            {ok.heartGained && ok.hearts && (
              <p className="ln-rise mt-3 inline-flex items-center gap-1.5 rounded-full bg-surface px-4 py-2 text-sm font-semibold" style={{ "--i": 4 } as React.CSSProperties}>
                <Heart className="ln-heart-gain size-5 fill-current text-[var(--bad)]" strokeWidth={1.75} aria-hidden />+1 vida · tienes {ok.hearts.hearts} de {ok.hearts.max}
              </p>
            )}
          </>
        ) : (
          <>
            <h1 className="mt-4 font-display text-2xl">No se ha guardado</h1>
            <p className="mt-2 text-sm text-muted">{result.ok ? "" : result.error}</p>
          </>
        )}
      </div>
      <div className="w-full max-w-md">
        {result && !ok
          ? <button type="button" onClick={retry} className="key-primary press min-h-12 w-full rounded-full text-base font-bold">Reintentar</button>
          : <button type="button" onClick={onDone} disabled={saving || !result} className="key-primary press min-h-12 w-full rounded-full text-base font-bold disabled:opacity-45" autoFocus>Continuar</button>}
      </div>
    </div>
  );
}

function Stat({ i, icon, label, value }: { i: number; icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="ln-rise flex flex-col items-center rounded-2xl border border-border bg-surface p-3" style={{ "--i": i } as React.CSSProperties}>
      <span className="text-[var(--accent-text)]">{icon}</span>
      <span className="num mt-1 font-display text-2xl leading-none">{value}</span>
      <span className="mt-1 text-xs text-muted">{label}</span>
    </div>
  );
}
