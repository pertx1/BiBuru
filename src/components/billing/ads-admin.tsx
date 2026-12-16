"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAd, saveAd, type AdInput } from "@/app/(app)/anuncios/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { AD_PLACEMENTS, type HouseAd } from "@/lib/billing/ads";

/** Anuncio propio (solo el dueño): título, texto, imagen, enlace, pantallas, peso y fechas. */
export function AdForm({ ad, onDone }: { ad?: HouseAd & { starts_on: string; ends_on: string }; onDone?: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <form className="grid grid-cols-2 gap-3" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const s = (k: string) => String(fd.get(k) ?? "").trim();
      const input: AdInput = {
        id: ad?.id, title: s("title"), body: s("body"), image_url: s("image_url"), link_url: s("link_url"), cta: s("cta"),
        placements: fd.getAll("placements").map(String) as AdInput["placements"], weight: Number(s("weight") || 1),
        starts_on: s("starts_on"), ends_on: s("ends_on"), active: fd.get("active") === "on",
      };
      start(async () => {
        const r = await saveAd(input);
        if (!r.ok) return setError(r.error);
        setError(null);
        toast({ message: ad ? "Anuncio guardado" : "Anuncio creado" });
        if (!ad) (e.target as HTMLFormElement).reset();
        onDone?.();
        router.refresh();
      });
    }}>
      <Field label="Título" htmlFor="ad-title" className="col-span-2"><Input id="ad-title" name="title" required maxLength={80} defaultValue={ad?.title} placeholder="Pásate a Max" /></Field>
      <Field label="Texto (opcional)" htmlFor="ad-body" className="col-span-2"><Input id="ad-body" name="body" maxLength={200} defaultValue={ad?.body ?? ""} /></Field>
      <Field label="Enlace" htmlFor="ad-link" hint="https://… o una ruta de la app, como /planes" className="col-span-2"><Input id="ad-link" name="link_url" required maxLength={500} defaultValue={ad?.link_url ?? "/planes"} /></Field>
      <Field label="Imagen (opcional)" htmlFor="ad-img" hint="https://…" className="col-span-2"><Input id="ad-img" name="image_url" maxLength={500} defaultValue={ad?.image_url ?? ""} /></Field>
      <Field label="Botón" htmlFor="ad-cta"><Input id="ad-cta" name="cta" maxLength={30} defaultValue={ad?.cta ?? ""} placeholder="Ver más" /></Field>
      <Field label="Peso (1–100)" htmlFor="ad-w"><Input id="ad-w" name="weight" inputMode="numeric" defaultValue={String(ad?.weight ?? 1)} /></Field>
      <Field label="Desde (opcional)" htmlFor="ad-from"><Input id="ad-from" name="starts_on" type="date" defaultValue={ad?.starts_on ?? ""} /></Field>
      <Field label="Hasta (opcional)" htmlFor="ad-to"><Input id="ad-to" name="ends_on" type="date" defaultValue={ad?.ends_on ?? ""} /></Field>
      <fieldset className="col-span-2 flex flex-wrap gap-x-4">
        <legend className="mb-1 text-sm font-medium">Dónde sale</legend>
        {AD_PLACEMENTS.map((p) => (
          <label key={p.id} className="flex min-h-11 items-center gap-2 text-[15px]">
            <input type="checkbox" name="placements" value={p.id} defaultChecked={ad ? ad.placements.includes(p.id) : true} className="size-5" />{p.label}
          </label>
        ))}
      </fieldset>
      <label className="col-span-2 flex min-h-11 items-center gap-2 text-[15px]"><input type="checkbox" name="active" defaultChecked={ad?.active ?? true} className="size-5" />Activo</label>
      {error && <p role="alert" className="col-span-2 text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={pending} className="col-span-2 justify-self-start">{ad ? "Guardar" : "Crear anuncio"}</Button>
    </form>
  );
}

export function AdRow({ ad }: { ad: HouseAd & { starts_on: string; ends_on: string } }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">{ad.title}{!ad.active && <span className="ml-2 text-sm font-normal text-muted">(apagado)</span>}</p>
        <p className="text-sm text-muted">{ad.placements.map((p) => AD_PLACEMENTS.find((x) => x.id === p)?.label ?? p).join(" · ")} · peso {ad.weight}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={() => setEditing((v) => !v)}>{editing ? "Cerrar" : "Editar"}</Button>
        <Button type="button" variant="secondary" className="text-bad" disabled={pending} onClick={() => { if (confirm("¿Borrar este anuncio?")) start(async () => { const r = await deleteAd(ad.id); toast({ message: r.ok ? "Anuncio borrado" : r.error }); router.refresh(); }); }}>Borrar</Button>
      </div>
      {editing && <div className="mt-2"><AdForm ad={ad} onDone={() => setEditing(false)} /></div>}
    </li>
  );
}
