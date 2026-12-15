"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { changeRoute, setMissionDone, setStepDone, setStreakAlert } from "@/app/(app)/ruta/actions";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { ROUTES } from "@/lib/ruta/catalog";
import { cn } from "@/lib/utils";

/** «Hecho» / «Deshacer» de una misión. Las automáticas se marcan solas, pero también se pueden marcar a mano. */
export function MissionToggle({ mission, done, auto, className }: { mission: string; done: boolean; auto: boolean; className?: string }) {
  const [pending, start] = useTransition();
  const [optimistic, set] = useOptimistic(done);
  const toast = useToast();
  const router = useRouter();
  const toggle = (value: boolean) => start(async () => {
    set(value);
    const r = await setMissionDone({ mission, done: value });
    if (!r.ok) { toast({ message: r.error }); return; }
    if (value) toast({ message: "¡Hecho! Cuenta para tu racha de hoy.", actionLabel: "Deshacer", onAction: () => toggle(false) });
    router.refresh();
  });
  return optimistic
    ? <Button type="button" variant="secondary" disabled={pending} onClick={() => toggle(false)} className={className}><Check className="size-4 text-good" aria-hidden />Hecha</Button>
    : <Button type="button" variant={auto ? "secondary" : "primary"} disabled={pending} onClick={() => toggle(true)} className={className}>{auto ? "Ya lo hice" : "Marcar como hecha"}</Button>;
}

/** Pasos de la guía, marcables (solo comodidad: no cuentan para la racha). */
export function GuideSteps({ mission, steps, initial }: { mission: string; steps: string[]; initial: number[] }) {
  const [, start] = useTransition();
  const [marked, set] = useOptimistic(new Set(initial), (cur: Set<number>, a: { i: number; on: boolean }) => { const n = new Set(cur); if (a.on) n.add(a.i); else n.delete(a.i); return n; });
  const toast = useToast();
  const router = useRouter();
  const done = marked.size;
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label="Pasos hechos">
          <div className="key-primary h-full rounded-full transition-[width]" style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
        <span className="num text-sm text-muted">{done}/{steps.length}</span>
      </div>
      <ol className="flex flex-col gap-2">
        {steps.map((s, i) => {
          const on = marked.has(i);
          return (
            <li key={i}>
              <button type="button" role="checkbox" aria-checked={on}
                onClick={() => start(async () => { set({ i, on: !on }); const r = await setStepDone({ mission, step: i, done: !on }); if (!r.ok) toast({ message: r.error }); router.refresh(); })}
                className="flex min-h-11 w-full items-start gap-3 rounded-2xl border border-border bg-surface p-3 text-left text-[15px] leading-snug md:text-sm">
                <span className={cn("mt-px flex size-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold", on ? "border-transparent bg-accent text-white" : "border-[var(--color-contour)] text-muted")}>
                  {on ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : i + 1}
                </span>
                <span className={cn(on && "text-muted line-through decoration-1")}>{s}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Cambiar de ruta (lo hecho se conserva). */
export function RoutePicker({ current, suggested }: { current: string; suggested: string }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">Cambiar de ruta</span>
      <Select value={current} disabled={pending} onChange={(e) => {
        const route = e.target.value;
        start(async () => { const r = await changeRoute({ route }); toast({ message: r.ok ? "Ruta cambiada. Lo que ya hiciste se conserva." : r.error }); router.refresh(); });
      }}>
        {ROUTES.map((r) => <option key={r.id} value={r.id}>{r.title}{r.id === suggested ? " (la que te encaja)" : ""}</option>)}
      </Select>
    </label>
  );
}

/** Interruptor del aviso de racha en peligro. */
export function StreakAlertToggle({ enabled }: { enabled: boolean }) {
  const [pending, start] = useTransition();
  const [on, set] = useOptimistic(enabled);
  const toast = useToast();
  const router = useRouter();
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" className="size-5" checked={on} disabled={pending}
        onChange={(e) => { const v = e.target.checked; start(async () => { set(v); const r = await setStreakAlert({ enabled: v }); if (!r.ok) toast({ message: r.error }); router.refresh(); }); }} />
      <span>Avisarme por la tarde si mi racha está en peligro</span>
    </label>
  );
}

