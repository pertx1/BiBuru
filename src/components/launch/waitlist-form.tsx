"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { Buru } from "@/components/brand/buru";
import { SaveButton } from "@/components/ui/save-button";
import { joinWaitlistPublic, type JoinState } from "@/app/lista/actions";
import { FOUNDER } from "@/lib/billing/plans";
import { firstTouch } from "@/lib/funnel/browser";
import { captureRef, myCode, saveMyCode } from "@/lib/launch/browser";
import { positionLine } from "@/lib/launch/phase";
import { ShareInvite } from "./share-invite";
import type { WaitInfo } from "./launch-context";

const control = "field-control min-h-12 w-full rounded-xl border border-[var(--color-field)] bg-surface px-3 text-base focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_oklab,var(--color-focus)_30%,transparent)]";

/** Tu puesto en la lista: «Eres el nº X de Y», invitadas y el botón para invitar. */
export function WaitResult({ status, fresh }: { status: WaitInfo; fresh?: boolean }) {
  return (
    <div className="flex flex-col gap-4 rounded-[1.5rem] border border-border bg-surface p-6" role="status">
      <div className="flex items-center gap-4">
        <Buru size={84} mood={fresh ? "surprise" : "breathe"} />
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--accent-text)]">{fresh ? "¡Estás dentro!" : "Tu puesto en la lista"}</p>
          <p className="font-display text-[2rem] leading-tight tabular-nums">{positionLine(status.rank, status.total)}</p>
          <p className="text-sm text-muted">{status.invites === 0 ? "Aún no se ha apuntado nadie con tu enlace." : status.invites === 1 ? "1 persona se ha apuntado con tu enlace." : `${status.invites} personas se han apuntado con tu enlace.`}</p>
        </div>
      </div>
      <p className="text-[15px]">
        {status.founder
          ? `Estás entre los ${FOUNDER.seats} primeros: las 72 primeras horas tras el lanzamiento el precio fundador (−${FOUNDER.percentOff} %) es solo para vosotros.`
          : `Los ${FOUNDER.seats} primeros tienen prioridad para el precio fundador (−${FOUNDER.percentOff} %). Invita y sube puestos.`}
      </p>
      <ShareInvite code={status.code} rank={status.rank} />
    </div>
  );
}

/** Apuntarse con el correo (sin cuenta). Campo trampa y tiempo mínimo contra bots; el `?ref=` de quien invita va oculto. */
export function WaitlistForm({ defaultRef }: { defaultRef?: string | null }) {
  const [state, action] = useActionState<JoinState, FormData>(joinWaitlistPublic, {});
  const tRef = useRef<HTMLInputElement>(null);
  const refRef = useRef<HTMLInputElement>(null);
  const srcRef = useRef<HTMLInputElement>(null);
  const medRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (tRef.current && !tRef.current.value) tRef.current.value = String(Date.now());
    if (refRef.current && !refRef.current.value) refRef.current.value = captureRef() ?? defaultRef ?? "";
    try {
      const t = firstTouch();
      if (srcRef.current) srcRef.current.value = t.source;
      if (medRef.current) medRef.current.value = t.medium ?? "";
      if (camRef.current) camRef.current.value = t.campaign ?? "";
    } catch { /* sin fuente */ }
  });
  useEffect(() => { if (state.status?.code) saveMyCode(state.status.code); }, [state.status]);

  if (state.ok && state.status) return <WaitResult status={state.status} fresh />;
  if (state.ok) {
    const code = myCode();
    return (
      <div className="flex flex-col items-center gap-3 rounded-[1.5rem] border border-border bg-surface p-8 text-center" role="status">
        <Buru size={100} mood="surprise" />
        <h3 className="font-display text-2xl">{state.already ? "Ya estabas en la lista" : "¡Apuntado!"}</h3>
        <p className="max-w-[36ch] text-muted">{state.already
          ? "Ese correo ya está apuntado. Si creas tu cuenta con él, verás tu puesto en la app."
          : "Te avisaremos el día del lanzamiento."}</p>
        {code && <Link href={`/lista?yo=${code}`} className="key-primary press inline-flex min-h-11 items-center rounded-full px-5 text-[15px] font-semibold">Ver mi puesto</Link>}
      </div>
    );
  }
  return (
    <form action={action} className="relative flex flex-col gap-3 rounded-[1.5rem] border border-border bg-surface p-5 md:p-6">
      <input ref={tRef} type="hidden" name="t" defaultValue="" />
      <input ref={refRef} type="hidden" name="ref" defaultValue={defaultRef ?? ""} />
      <input ref={srcRef} type="hidden" name="src" defaultValue="" />
      <input ref={medRef} type="hidden" name="medium" defaultValue="" />
      <input ref={camRef} type="hidden" name="campaign" defaultValue="" />
      {/* Trampa para bots: invisible y fuera del orden de tabulación. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden>
        <label htmlFor="wl-web">No rellenes esto</label><input id="wl-web" name="web" tabIndex={-1} autoComplete="off" />
      </div>
      <label htmlFor="wl-email" className="text-sm font-medium">Tu correo</label>
      <input id="wl-email" name="email" type="email" required maxLength={254} defaultValue={state.email} className={control} autoComplete="email" inputMode="email" placeholder="tu@correo.com" />
      {state.error && <p role="alert" className="text-sm text-bad">{state.error}</p>}
      <SaveButton pendingLabel="Apuntando…" className="min-h-12 text-base">Apuntarme a la lista</SaveButton>
      <p className="text-sm text-muted">Solo lo usamos para la lista y el aviso del lanzamiento. Más en <a href="/privacidad" className="underline underline-offset-2">Privacidad</a>.</p>
    </form>
  );
}
