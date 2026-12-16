"use client";

import { useActionState, useEffect, useRef } from "react";
import { Buru } from "@/components/brand/buru";
import { SaveButton } from "@/components/ui/save-button";
import { firstTouch } from "@/lib/funnel/browser";
import { cn } from "@/lib/utils";
import { requestInfo, type LeadState } from "./actions";

const control = "field-control min-h-12 w-full rounded-xl border border-[var(--color-field)] bg-surface px-3 text-base focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]";

function F({ id, label, optional, children }: { id: string; label: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}{optional && <span className="font-normal text-muted"> (opcional)</span>}</label>
      {children}
    </div>
  );
}

/** «Pide información» (centros educativos): sin correo automático; lo leemos y respondemos a mano. */
export function LeadForm() {
  const [state, action] = useActionState<LeadState, FormData>(requestInfo, {});
  const tRef = useRef<HTMLInputElement>(null);
  const srcRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (tRef.current && !tRef.current.value) tRef.current.value = String(Date.now());
    try { if (srcRef.current) srcRef.current.value = firstTouch().source; } catch { /* sin fuente */ }
  });
  const v = state.fields ?? {};

  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[1.5rem] border border-border bg-surface p-8 text-center" role="status">
        <Buru size={110} mood="surprise" />
        <h3 className="font-display text-2xl">¡Recibido!</h3>
        <p className="max-w-[36ch] text-muted">Te escribiremos al correo que has puesto para contarte cómo funciona en tu centro.</p>
      </div>
    );
  }
  return (
    <form action={action} className="relative flex flex-col gap-4 rounded-[1.5rem] border border-border bg-surface p-5 md:p-7">
      <input ref={tRef} type="hidden" name="t" defaultValue="" />
      <input ref={srcRef} type="hidden" name="src" defaultValue="" />
      {/* Trampa para bots: invisible y fuera del orden de tabulación. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden>
        <label htmlFor="web">No rellenes esto</label><input id="web" name="web" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <F id="center" label="Centro o programa"><input id="center" name="center" required maxLength={120} defaultValue={v.center} className={control} autoComplete="organization" /></F>
        <F id="city" label="Localidad" optional><input id="city" name="city" maxLength={80} defaultValue={v.city} className={control} autoComplete="address-level2" /></F>
        <F id="contact" label="Tu nombre"><input id="contact" name="contact" required maxLength={120} defaultValue={v.contact} className={control} autoComplete="name" /></F>
        <F id="role" label="Tu cargo" optional><input id="role" name="role" maxLength={80} defaultValue={v.role} placeholder="Profesora de FOL, coordinador…" className={control} autoComplete="organization-title" /></F>
        <F id="email" label="Correo"><input id="email" name="email" type="email" required maxLength={254} defaultValue={v.email} className={control} autoComplete="email" /></F>
        <F id="phone" label="Teléfono" optional><input id="phone" name="phone" type="tel" maxLength={20} defaultValue={v.phone} className={control} autoComplete="tel" /></F>
        <F id="students" label="Alumnos aproximados" optional><input id="students" name="students" inputMode="numeric" maxLength={6} defaultValue={v.students} className={cn(control, "tabular-nums")} /></F>
      </div>
      <F id="message" label="¿Qué os gustaría hacer?" optional>
        <textarea id="message" name="message" maxLength={1000} rows={4} defaultValue={v.message} className={cn(control, "py-3")} placeholder="Curso, asignatura, fechas, cuántos grupos…" />
      </F>
      {state.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      <SaveButton pendingLabel="Enviando…" className="min-h-12 self-start px-6 text-base">Pedir información</SaveButton>
      <p className="text-sm text-muted">Solo usamos estos datos para responderte. Más en <a href="/privacidad" className="underline underline-offset-2">Privacidad</a>.</p>
    </form>
  );
}
