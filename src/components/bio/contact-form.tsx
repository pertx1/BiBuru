"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/**
 * «Trabaja conmigo» de la página pública. Envía a /api/bio/contacto (honeypot `web` oculto y la hora en que se pintó:
 * un envío en menos de 3 s se descarta sin decir nada). Sin Zod: la validación de verdad está en el servidor.
 */
export function ContactForm({ slug, name }: { slug: string; name: string }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const shownAt = useRef(0);
  useEffect(() => { shownAt.current = Date.now(); }, []);

  if (state === "done") {
    return (
      <section id="contacto" className="w-full rounded-[22px] border border-border bg-surface p-5 text-center" role="status">
        <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-[var(--color-green-soft)] text-good"><Check className="size-5" strokeWidth={1.75} aria-hidden /></span>
        <p className="mt-3 font-display text-xl">Enviado</p>
        <p className="mt-1 text-sm text-muted">{name} lo verá en BiBuru y te contestará al correo que has dejado.</p>
      </section>
    );
  }
  return (
    <section id="contacto" className="w-full rounded-[22px] border border-border bg-surface p-5" aria-labelledby="bio-contact">
      <h2 id="bio-contact" className="font-display text-xl">Trabaja conmigo</h2>
      <p className="mt-1 text-sm text-muted">¿Eres una marca? Cuéntame la idea y te respondo.</p>
      <form className="mt-4 flex flex-col gap-3" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null); setState("sending");
        try {
          const res = await fetch("/api/bio/contacto", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug, t: shownAt.current, name: f.get("name"), email: f.get("email"), company: f.get("company"), message: f.get("message"), budget: f.get("budget"), web: f.get("web") }),
          });
          const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
          if (res.ok && j.ok) setState("done");
          else { setError(j.error ?? "No se pudo enviar. Prueba en un rato."); setState("idle"); }
        } catch {
          setError("Sin conexión. Prueba otra vez."); setState("idle");
        }
      }}>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Tu nombre<Input name="name" required maxLength={80} autoComplete="name" className="font-normal" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Correo<Input name="email" type="email" required maxLength={200} autoComplete="email" className="font-normal" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Marca (opcional)<Input name="company" maxLength={80} autoComplete="organization" className="font-normal" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Qué propones<Textarea name="message" required minLength={10} maxLength={1500} className="font-normal" /></label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">Presupuesto (opcional)<Input name="budget" maxLength={60} placeholder="Ej.: 200 € o producto" className="font-normal" /></label>
        {/* Honeypot: invisible para las personas y fuera del orden de tabulación. */}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden"><label>Web<input name="web" tabIndex={-1} autoComplete="off" /></label></div>
        {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
        <Button type="submit" disabled={state === "sending"} className="min-h-12">{state === "sending" ? "Enviando…" : "Enviar propuesta"}</Button>
      </form>
    </section>
  );
}
