"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowLeft } from "lucide-react";
import { Buru, Thinking } from "@/components/brand/buru";
import { track } from "@/lib/funnel/browser";
import { pickResult, QUESTIONS, resultHref, type Answers } from "@/lib/landing/quiz";
import { cn } from "@/lib/utils";

/**
 * Test «¿Qué negocio de redes te va?»: una pregunta por pantalla. Al contestar la última, el resultado va a la URL
 * (`/test?r=<tipo>`) y lo pinta el servidor. No se guarda nada. Sin Zod (ni directo ni indirecto).
 */
export function Quiz() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [pending, start] = useTransition();
  const q = QUESTIONS[step];
  const total = QUESTIONS.length;

  function choose(optionId: string) {
    const next = { ...answers, [q.id]: optionId };
    if (step === 0) track("test_start");
    if (step === total - 1) track("test_done");
    setAnswers(next);
    if (step < total - 1) { setStep(step + 1); window.scrollTo({ top: 0 }); return; }
    start(() => router.push(resultHref(pickResult(next))));
  }

  if (pending) {
    return (
      <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 text-center" role="status">
        <Buru size={140} mood="think" />
        <Thinking />
        <p className="text-lg text-muted">Buru está mirando tus respuestas…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col py-8 md:py-16">
      <div className="flex items-center justify-between gap-3">
        {step > 0 ? (
          <button type="button" onClick={() => setStep(step - 1)} className="-ml-3 inline-flex min-h-11 items-center gap-1 rounded-full px-3 font-medium text-muted hover:text-foreground">
            <ArrowLeft className="size-4" aria-hidden /> Atrás
          </button>
        ) : <span className="text-sm font-medium text-muted">¿Qué negocio de redes te va?</span>}
        <span className="num text-sm text-muted" aria-live="polite">{step + 1} de {total}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={step} aria-label="Progreso del test">
        <div className="key-primary h-full rounded-full transition-[width] duration-[var(--dur-short)]" style={{ width: `${(step / total) * 100}%` }} />
      </div>

      <fieldset key={q.id} className="anim-rise mt-10">
        <legend className="font-display text-[2.25rem] leading-[1.05] sm:text-[3rem]">{q.title}</legend>
        {q.hint && <p className="mt-3 text-lg text-muted">{q.hint}</p>}
        <div className="mt-8 flex flex-col gap-3">
          {q.options.map((o) => (
            <button
              key={o.id} type="button" onClick={() => choose(o.id)} aria-pressed={answers[q.id] === o.id}
              className={cn(
                "press flex min-h-14 w-full items-center rounded-2xl border border-border bg-surface px-5 py-3 text-left text-[17px] font-medium",
                answers[q.id] === o.id && "ring-2 ring-accent",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="mt-8 text-sm text-muted">No guardamos tus respuestas.</p>
    </div>
  );
}
