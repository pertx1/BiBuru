"use client";

import { useActionState, useState, useTransition } from "react";
import { Rocket } from "lucide-react";
import { launchNow, saveLaunchSettings, type LaunchFormState } from "@/app/(app)/lanzamiento/actions";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SaveButton } from "@/components/ui/save-button";
import { MODE_LABEL, type BillingMode } from "@/lib/launch/phase";
import { cn } from "@/lib/utils";

const MODE_TEXT: Record<BillingMode, string> = {
  prelaunch: "Los planes se aplican (todos en Gratis salvo tú) y no se puede pagar: los botones apuntan a la lista. Pasa solo a lanzado en la fecha, si ya está la clave de Stripe.",
  live: "Se cobra ya (Checkout, prueba de 15 días con tarjeta, comisión de marcas). Sin clave de Stripe sigue en prelanzamiento.",
  off: "Todo incluido para todos, sin límites, muros ni anuncios (como antes). Para volver atrás.",
};

/** Modo y fecha/hora de lanzamiento (Madrid). La fecha se escribe con el selector del sistema y se enseña dd/mm/aaaa. */
export function LaunchSettings({ mode, date, time }: { mode: BillingMode; date: string; time: string }) {
  const [state, action] = useActionState<LaunchFormState, FormData>(saveLaunchSettings, {});
  const [picked, setPicked] = useState<BillingMode>(mode);
  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Modo</legend>
        {(["prelaunch", "live", "off"] as const).map((m) => (
          <label key={m} className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border bg-surface p-3", picked === m ? "border-accent" : "border-border")}>
            <input type="radio" name="mode" value={m} checked={picked === m} onChange={() => setPicked(m)} className="mt-1 size-5 shrink-0 accent-[var(--color-accent)]" />
            <span className="min-w-0">
              <span className="block font-semibold">{MODE_LABEL[m]}</span>
              <span className="block text-sm text-muted">{MODE_TEXT[m]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Día de lanzamiento" htmlFor="launch-date" hint="Vacío = «Muy pronto», sin cuenta atrás.">
          <Input id="launch-date" name="date" type="date" defaultValue={date} />
        </Field>
        <Field label="Hora (Madrid)" htmlFor="launch-time" hint="Si no la pones, a las 12:00.">
          <Input id="launch-time" name="time" type="time" defaultValue={time} />
        </Field>
      </div>
      {state.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-good">{state.note}</p>}
      <SaveButton className="self-start">Guardar</SaveButton>
    </form>
  );
}

/** «Lanzar ahora» con confirmación en dos pasos (sin ventanas del sistema). */
export function LaunchNowButton({ hasKey }: { hasKey: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [msg, setMsg] = useState<LaunchFormState>({});
  const [pending, start] = useTransition();
  const go = () => start(async () => { setMsg(await launchNow()); setConfirming(false); });
  return (
    <div className="flex flex-col gap-2">
      {!confirming ? (
        <button type="button" onClick={() => setConfirming(true)} className="key-primary press inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full px-5 text-[15px] font-semibold">
          <Rocket className="size-4" strokeWidth={1.75} aria-hidden />Lanzar ahora
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-2xl border border-accent bg-surface p-3" role="alertdialog" aria-label="Confirmar lanzamiento">
          <p className="text-[15px] font-semibold">¿Lanzar ahora?</p>
          <p className="text-sm text-muted">{hasKey
            ? "Se abren los pagos para todos, la cuenta atrás desaparece y se avisa a quien está en la lista con cuenta."
            : "Falta la clave de Stripe: quedará preparado y se lanzará en cuanto la pongas."}</p>
          <div className="flex flex-wrap gap-2">
            <SaveButton type="button" pending={pending} pendingLabel="Lanzando…" onClick={go}>Sí, lanzar</SaveButton>
            <button type="button" onClick={() => setConfirming(false)} className="press inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-[15px] font-semibold">Cancelar</button>
          </div>
        </div>
      )}
      {msg.error && <p role="alert" className="text-sm text-bad">{msg.error}</p>}
      {msg.ok && <p role="status" className="text-sm text-good">{msg.note}</p>}
    </div>
  );
}
