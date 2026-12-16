"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveBrand } from "@/app/(app)/ofertas/actions";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export type BrandInitial = { name: string; website: string; instagram: string; about: string; contact_email: string; country: string; city: string };

/** «Soy una marca»: datos de la marca (los revisa el dueño de la app antes de que sus ofertas salgan en el tablón). */
export function BrandForm({ initial, isNew }: { initial: BrandInitial; isNew: boolean }) {
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const set = (k: keyof BrandInitial) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => {
      e.preventDefault();
      setMsg(null);
      start(async () => {
        const r = await saveBrand(f);
        if (!r.ok) setMsg(r.error); else { setMsg("Guardado"); router.refresh(); }
      });
    }}>
      <Field label="Nombre de la marca" htmlFor="br-name"><Input id="br-name" value={f.name} onChange={set("name")} maxLength={80} required autoComplete="organization" /></Field>
      <Field label="Web" htmlFor="br-web" hint="Con https://. Ayuda a que la aprobemos antes."><Input id="br-web" value={f.website} onChange={set("website")} maxLength={300} inputMode="url" placeholder="https://" autoCapitalize="none" /></Field>
      <Field label="Instagram" htmlFor="br-ig"><Input id="br-ig" value={f.instagram} onChange={set("instagram")} maxLength={31} placeholder="@tumarca" autoCapitalize="none" /></Field>
      <Field label="Correo de contacto" htmlFor="br-mail" hint="Solo lo ve el creador que aceptes."><Input id="br-mail" type="email" value={f.contact_email} onChange={set("contact_email")} maxLength={200} autoComplete="email" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="País" htmlFor="br-country"><Input id="br-country" value={f.country} onChange={set("country")} maxLength={60} /></Field>
        <Field label="Ciudad" htmlFor="br-city"><Input id="br-city" value={f.city} onChange={set("city")} maxLength={60} /></Field>
      </div>
      <Field label="Qué vendéis (opcional)" htmlFor="br-about"><Textarea id="br-about" value={f.about} onChange={set("about")} maxLength={600} /></Field>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Guardando…" : isNew ? "Crear perfil de marca" : "Guardar"}</Button>
        {msg && <span role="status" className="text-sm text-muted">{msg}</span>}
      </div>
    </form>
  );
}
