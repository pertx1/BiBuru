"use client";

import { Sparkles, X } from "lucide-react";
import { useState, useTransition } from "react";
import { writePostWithAi } from "@/app/(app)/redes/ai-actions";
import { Paywall } from "@/components/billing/paywall";
import { Thinking } from "@/components/brand/buru";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * «Escribir con IA» dentro de una publicación (Max): a partir de la idea, el texto (va al campo de texto) o el guion
 * (va a «Notas e ideas»). Nada se guarda hasta que la persona guarda la publicación. Sin plan, el muro de pago.
 */
export function AiWrite({ allowed, initialIdea, businessId, network, onText, onScript }: {
  allowed: boolean; initialIdea: string; businessId: string | null; network: "instagram" | "tiktok" | null;
  onText: (t: string) => void; onScript: (t: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [idea, setIdea] = useState(initialIdea.slice(0, 600));
  const [error, setError] = useState<string | null>(null);
  const [paywall, setPaywall] = useState(!allowed);
  const [pending, start] = useTransition();
  const run = (kind: "texto" | "guion") => start(async () => {
    setError(null);
    const r = await writePostWithAi({ kind, idea, businessId, network });
    if (r.ok) { (kind === "texto" ? onText : onScript)(r.text); setOpen(false); return; }
    if (r.paywall) setPaywall(true);
    setError(r.error);
  });

  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="press inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-border bg-surface px-3.5 text-sm font-medium md:min-h-9">
      <Sparkles className="size-4 text-accent" strokeWidth={1.75} aria-hidden /> Escribir con IA
    </button>
  );
  return (
    <section aria-label="Escribir con IA" className="relative rounded-2xl border border-border bg-surface p-3">
      <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="absolute top-1 right-1 flex size-11 items-center justify-center rounded-full text-muted"><X className="size-4" aria-hidden /></button>
      {paywall ? <Paywall feature="aiScripts" /> : (
        <div className="flex flex-col gap-2.5">
          <label htmlFor="ai-idea" className="pr-10 font-semibold">¿De qué va?</label>
          <Input id="ai-idea" value={idea} maxLength={600} onChange={(e) => setIdea(e.target.value)} placeholder="Ej.: enseño cómo empaqueto un pedido" />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          {pending ? <p className="flex min-h-11 items-center justify-center gap-2 text-sm text-muted" role="status"><Thinking /> Escribiendo…</p> : (
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" disabled={idea.trim().length < 3} onClick={() => run("guion")}>Guion</Button>
              <Button type="button" disabled={idea.trim().length < 3} onClick={() => run("texto")}>Texto</Button>
            </div>
          )}
          <p className="text-xs text-muted">El texto va al campo de arriba; el guion, a «Notas e ideas». Revísalo antes de guardar.</p>
        </div>
      )}
    </section>
  );
}
