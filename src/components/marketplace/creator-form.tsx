"use client";

import { useState, useTransition } from "react";
import { saveCreatorProfile } from "@/app/(app)/ofertas/actions";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MAX_NICHES, NETWORK_LABEL, NETWORKS, NICHES, type Network } from "@/lib/marketplace/catalog";
import { formatFollowers } from "@/lib/marketplace/requirements";
import { cn } from "@/lib/utils";

export type CreatorInitial = { country: string; city: string; niches: string[]; declared: Partial<Record<Network, number>>; about: string };

/** Ficha del creador: zona, nichos (máx. 8) y seguidores de las redes sin cuenta conectada. */
export function CreatorForm({ initial, synced }: { initial: CreatorInitial; synced: Partial<Record<Network, number>> }) {
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toggle = (n: string) => setF((x) => ({ ...x, niches: x.niches.includes(n) ? x.niches.filter((y) => y !== n) : x.niches.length >= MAX_NICHES ? x.niches : [...x.niches, n] }));
  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => {
      e.preventDefault();
      setMsg(null);
      start(async () => {
        const declared = Object.fromEntries(NETWORKS.filter((n) => synced[n] === undefined && typeof f.declared[n] === "number").map((n) => [n, f.declared[n]]));
        const r = await saveCreatorProfile({ country: f.country, city: f.city, niches: f.niches, declared, about: f.about });
        setMsg(r.ok ? "Guardado" : r.error);
      });
    }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="País" htmlFor="cr-country"><Input id="cr-country" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} maxLength={60} placeholder="España" autoComplete="country-name" /></Field>
        <Field label="Ciudad" htmlFor="cr-city"><Input id="cr-city" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} maxLength={60} autoComplete="address-level2" /></Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Nichos <span className="font-normal text-muted">(hasta {MAX_NICHES})</span></legend>
        <div className="flex flex-wrap gap-2">
          {NICHES.map((n) => {
            const on = f.niches.includes(n);
            return (
              <button key={n} type="button" aria-pressed={on} onClick={() => toggle(n)}
                className={cn("inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium md:min-h-9", on ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}>{n}</button>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Seguidores</legend>
        {NETWORKS.map((n) => (
          synced[n] !== undefined
            ? <p key={n} className="flex min-h-11 items-center justify-between rounded-xl bg-fill px-3 text-sm"><span>{NETWORK_LABEL[n]}</span><span className="num font-semibold">{formatFollowers(synced[n]!)} <span className="font-normal text-muted">· conectada</span></span></p>
            : (
              <Field key={n} label={NETWORK_LABEL[n]} htmlFor={`cr-${n}`}>
                <Input id={`cr-${n}`} inputMode="numeric" value={f.declared[n] ?? ""} placeholder="Sin cuenta"
                  onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setF({ ...f, declared: { ...f.declared, [n]: v ? Math.min(Number(v), 1_000_000_000) : undefined } }); }} />
              </Field>
            )
        ))}
        <p className="text-xs text-muted">Las cuentas conectadas en Crear › Contenido se actualizan solas. Lo que escribas a mano se enseña a las marcas como «dato que indicas tú».</p>
      </fieldset>
      <Field label="Sobre ti (opcional)" htmlFor="cr-about"><Textarea id="cr-about" value={f.about} onChange={(e) => setF({ ...f, about: e.target.value })} maxLength={400} placeholder="Qué haces, para quién y qué tipo de contenido te sale mejor." /></Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar ficha"}</Button>
        {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
      </div>
    </form>
  );
}
