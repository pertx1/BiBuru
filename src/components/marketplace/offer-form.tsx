"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteOffer, saveOffer } from "@/app/(app)/ofertas/actions";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  DEFAULT_OFFER_AGE, MAX_NICHES, MIN_OFFER_AGE, NETWORK_LABEL, NETWORKS, NICHES, OFFER_KIND_HINT, OFFER_KIND_LABEL, OFFER_KINDS, PAY_LABEL, PAY_TYPES,
  type Network, type OfferKind, type OfferStatus, type PayType,
} from "@/lib/marketplace/catalog";
import { cn } from "@/lib/utils";

export type OfferInitial = {
  title: string; description: string; kind: OfferKind; networks: Network[]; min_followers: Partial<Record<Network, number>>;
  country: string; city: string; niches: string[]; min_age: number; pay_type: PayType; pay: string; product_note: string; slots: number; deadline: string; status: OfferStatus;
};
export const EMPTY_OFFER: OfferInitial = {
  title: "", description: "", kind: "ugc", networks: ["instagram"], min_followers: {}, country: "", city: "", niches: [], min_age: DEFAULT_OFFER_AGE,
  pay_type: "fixed", pay: "", product_note: "", slots: 1, deadline: "", status: "open",
};

const chip = (on: boolean) => cn("inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium md:min-h-9", on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface");

/** Crear o editar una oferta. Publicar es gratis; sale en el tablón cuando la marca está aprobada. */
export function OfferForm({ initial, id }: { initial: OfferInitial; id?: string }) {
  const [f, setF] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = <K extends keyof OfferInitial>(k: K, v: OfferInitial[K]) => setF((x) => ({ ...x, [k]: v }));
  const submit = (status: OfferStatus) => {
    setError(null);
    start(async () => {
      const min = Object.fromEntries(Object.entries(f.min_followers).filter(([, v]) => typeof v === "number" && v > 0));
      const r = await saveOffer({ ...f, min_followers: min, status, deadline: f.deadline || null }, id);
      if (!r.ok) setError(r.error); else router.push(`/ofertas/marca/${r.id}`);
    });
  };
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); submit("open"); }}>
      <Field label="Título" htmlFor="of-title"><Input id="of-title" value={f.title} onChange={(e) => set("title", e.target.value)} maxLength={100} required placeholder="Ej.: Vídeo UGC probando nuestra crema" /></Field>
      <Field label="Qué necesitas" htmlFor="of-desc"><Textarea id="of-desc" value={f.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} required className="min-h-32"
        placeholder="Formato, duración, mensajes clave, plazos y derechos de uso." /></Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Tipo</legend>
        <div className="flex flex-wrap gap-2">{OFFER_KINDS.map((k) => <button key={k} type="button" aria-pressed={f.kind === k} className={chip(f.kind === k)} onClick={() => set("kind", k)}>{OFFER_KIND_LABEL[k]}</button>)}</div>
        <p className="mt-1.5 text-xs text-muted">{OFFER_KIND_HINT[f.kind]}</p>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Redes y seguidores mínimos</legend>
        <div className="flex flex-col gap-2">
          {NETWORKS.map((n) => {
            const on = f.networks.includes(n);
            return (
              <div key={n} className="flex items-center gap-2">
                <button type="button" aria-pressed={on} className={cn(chip(on), "w-28 justify-center")} onClick={() => set("networks", on ? f.networks.filter((x) => x !== n) : [...f.networks, n])}>{NETWORK_LABEL[n]}</button>
                {on && <Input aria-label={`Seguidores mínimos en ${NETWORK_LABEL[n]}`} inputMode="numeric" placeholder="Sin mínimo" value={f.min_followers[n] ?? ""}
                  onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); set("min_followers", { ...f.min_followers, [n]: v ? Number(v) : undefined }); }} />}
              </div>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Pago</legend>
        <div className="flex flex-wrap gap-2">{PAY_TYPES.map((p) => <button key={p} type="button" aria-pressed={f.pay_type === p} className={chip(f.pay_type === p)} onClick={() => set("pay_type", p)}>{PAY_LABEL[p]}</button>)}</div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {f.pay_type !== "product" && <Field label="Cuánto pagas (€)" htmlFor="of-pay"><Input id="of-pay" inputMode="decimal" value={f.pay} onChange={(e) => set("pay", e.target.value)} placeholder="150" maxLength={20} /></Field>}
          {f.pay_type !== "fixed" && <Field label="Qué producto envías" htmlFor="of-prod"><Input id="of-prod" value={f.product_note} onChange={(e) => set("product_note", e.target.value)} maxLength={300} /></Field>}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Plazas" htmlFor="of-slots"><Input id="of-slots" type="number" min={1} max={500} value={f.slots} onChange={(e) => set("slots", Number(e.target.value) || 1)} /></Field>
        <Field label="Fecha límite" htmlFor="of-deadline"><Input id="of-deadline" type="date" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} /></Field>
      </div>
      <details className="rounded-2xl border border-border bg-surface p-3">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium">Más requisitos (zona, nichos, edad)</summary>
        <div className="mt-3 flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="País" htmlFor="of-country"><Input id="of-country" value={f.country} onChange={(e) => set("country", e.target.value)} maxLength={60} placeholder="Cualquiera" /></Field>
            <Field label="Ciudad" htmlFor="of-city"><Input id="of-city" value={f.city} onChange={(e) => set("city", e.target.value)} maxLength={60} placeholder="Cualquiera" /></Field>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Nichos <span className="font-normal text-muted">(vale con uno en común)</span></legend>
            <div className="flex flex-wrap gap-2">
              {NICHES.map((n) => { const on = f.niches.includes(n); return <button key={n} type="button" aria-pressed={on} className={chip(on)} onClick={() => set("niches", on ? f.niches.filter((x) => x !== n) : f.niches.length >= MAX_NICHES ? f.niches : [...f.niches, n])}>{n}</button>; })}
            </div>
          </fieldset>
          <Field label="Edad mínima" htmlFor="of-age" hint={`Nunca menos de ${MIN_OFFER_AGE}.`}>
            <Select id="of-age" value={f.min_age} onChange={(e) => set("min_age", Number(e.target.value))}>
              {[16, 18, 21, 25, 30, 35].map((a) => <option key={a} value={a}>{a} años</option>)}
            </Select>
          </Field>
        </div>
      </details>
      {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" disabled={pending} className="min-h-12 sm:flex-1">{pending ? "Guardando…" : id && initial.status === "open" ? "Guardar" : "Publicar oferta"}</Button>
        {(!id || initial.status === "draft") && <Button type="button" variant="secondary" disabled={pending} onClick={() => submit("draft")}>Guardar borrador</Button>}
        {id && <Button type="button" variant="secondary" disabled={pending} className="text-bad"
          onClick={() => { if (confirm("¿Borrar la oferta y sus solicitudes?")) start(async () => { const r = await deleteOffer(id); if (!r.ok) setError(r.error); else router.push("/ofertas/marca"); }); }}>Borrar</Button>}
      </div>
    </form>
  );
}
