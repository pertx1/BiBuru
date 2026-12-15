"use client";

import { Moon, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { addRest, deleteRest, setBufferTarget } from "@/app/(app)/redes/buffer-actions";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { BUFFER_DAY_OPTIONS, restLabel, type BufferDay, type RestPeriod } from "@/lib/content/buffer";
import { BufferStrip } from "./buffer-strip";
import { CreateInGap } from "./create-in-gap";

/**
 * Bloque «Colchón de contenido» de Redes › Contenido: cuántos días por delante tienes contenido listo, los huecos,
 * crear en el primer hueco, el objetivo (días) y el modo descanso (días u horas en que BiBuru no te pide publicar).
 */
export function BufferPanel({ text, days, target, firstGap, rests, today, businessId, basePath }: {
  text: string; days: BufferDay[]; target: number; firstGap: string | null; rests: RestPeriod[]; today: string; businessId: string | null; basePath: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  const [restOpen, setRestOpen] = useState(false);
  const [form, setForm] = useState({ startsOn: today, endsOn: today, startTime: "", endTime: "", note: "" });
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, done?: () => void) => start(async () => {
    const r = await fn();
    if (!r.ok) { toast({ message: r.error ?? "No se pudo guardar" }); return; }
    done?.();
    router.refresh();
  });
  const gaps = days.filter((d) => d.status === "gap").length;

  return (
    <section aria-labelledby="colchon-title" className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="colchon-title" className="font-display text-xl">Colchón de <span className="text-accent">contenido</span></h2>
        <label className="flex items-center gap-2 text-sm text-muted">
          Objetivo
          <Select aria-label="Objetivo de días cubiertos" value={String(target)} disabled={busy} className="w-auto"
            onChange={(e) => run(() => setBufferTarget(Number(e.target.value)))}>
            {[...new Set([...BUFFER_DAY_OPTIONS, target])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n} días</option>)}
          </Select>
        </label>
      </header>
      <p className="text-[15px] font-semibold">{text}{gaps > 0 && <span className="font-normal text-muted"> · {gaps} {gaps === 1 ? "hueco" : "huecos"}</span>}</p>
      <BufferStrip days={days} compact={days.length > 14} />
      <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted" aria-hidden>
        <li className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full bg-accent dark:bg-[var(--accent-text)]" />Cubierto</li>
        <li className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full border border-accent" />Solo borrador</li>
        <li className="flex items-center gap-1.5"><span className="h-2 w-4 rounded-full border border-dashed border-bad" />Hueco</li>
        <li className="flex items-center gap-1.5"><span className="buffer-rest h-2 w-4 rounded-full border border-border" />Descanso</li>
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {firstGap && <CreateInGap day={firstGap} today={today} businessId={businessId} basePath={basePath} />}
        <Button type="button" variant="ghost" className="px-3" onClick={() => setRestOpen((o) => !o)} aria-expanded={restOpen}>
          <Moon className="size-4" aria-hidden /> Modo descanso{rests.length ? ` (${rests.length})` : ""}
        </Button>
      </div>

      {restOpen && (
        <div className="flex flex-col gap-3 rounded-lg border border-border p-3">
          <p className="text-sm text-muted">Los días de descanso no cuentan como hueco, no te llegan avisos de redes y la Revisión no los cuenta. Lo que ya tengas programado sale igual.</p>
          {rests.length > 0 && (
            <ul className="flex flex-col divide-y divide-border">
              {rests.map((r) => (
                <li key={r.id} className="flex min-h-11 items-center gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{restLabel(r)}{r.note ? <span className="text-muted"> · {r.note}</span> : null}</span>
                  <button type="button" disabled={busy} onClick={() => r.id && run(() => deleteRest(r.id!))} aria-label={`Quitar descanso ${restLabel(r)}`}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-muted hover:bg-fill hover:text-bad md:min-h-9 md:min-w-9">
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form className="grid grid-cols-2 gap-2 sm:grid-cols-4" onSubmit={(e) => {
            e.preventDefault();
            run(() => addRest(form), () => setForm({ startsOn: today, endsOn: today, startTime: "", endTime: "", note: "" }));
          }}>
            <Field label="Desde" htmlFor="rest-from"><Input id="rest-from" type="date" required value={form.startsOn} min={today} onChange={(e) => setForm((f) => ({ ...f, startsOn: e.target.value, endsOn: f.endsOn < e.target.value ? e.target.value : f.endsOn }))} /></Field>
            <Field label="Hasta" htmlFor="rest-to"><Input id="rest-to" type="date" required value={form.endsOn} min={form.startsOn} onChange={(e) => setForm((f) => ({ ...f, endsOn: e.target.value }))} /></Field>
            <Field label="Desde las (opcional)" htmlFor="rest-from-time"><Input id="rest-from-time" type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} /></Field>
            <Field label="Hasta las (opcional)" htmlFor="rest-to-time"><Input id="rest-to-time" type="time" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} /></Field>
            <Field label="Nota (opcional)" htmlFor="rest-note" className="col-span-2 sm:col-span-3"><Input id="rest-note" maxLength={120} placeholder="Navidad" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} /></Field>
            <div className="col-span-2 flex items-end sm:col-span-1"><Button type="submit" disabled={busy} className="w-full">Añadir descanso</Button></div>
          </form>
        </div>
      )}
    </section>
  );
}
