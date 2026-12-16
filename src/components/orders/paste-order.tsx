"use client";

import { ClipboardPaste, Sparkles, X } from "lucide-react";
import { useState, useTransition } from "react";
import { parsePastedChat } from "@/app/(app)/negocios/paste-actions";
import { Paywall } from "@/components/billing/paywall";
import { Thinking } from "@/components/brand/buru";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import type { PasteResult } from "@/lib/orders/paste";

/**
 * «Pegar conversación» en Nuevo pedido (Max): se pega el chat de WhatsApp o Instagram, la IA propone el pedido y el
 * formulario se rellena para revisarlo. No guarda nada. Sin plan, el muro de pago en el mismo sitio.
 */
export function PasteOrder({ businessId, allowed, channels, onFilled }: { businessId: string; allowed: boolean; channels: string[]; onFilled: (r: PasteResult) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [paywall, setPaywall] = useState(!allowed);
  const [pending, start] = useTransition();

  async function fromClipboard() {
    try { const t = await navigator.clipboard.readText(); if (t) setText(t); } catch { /* sin permiso: se pega a mano */ }
  }
  const run = () => start(async () => {
    setError(null);
    const r = await parsePastedChat({ businessId, text, channels: channels.slice(0, 20) });
    if (r.ok) { onFilled(r.result); return; }
    if (r.paywall) setPaywall(true);
    setError(r.error);
  });

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="press flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-3.5 text-left">
        <span className="key-primary flex size-10 shrink-0 items-center justify-center rounded-full" aria-hidden><ClipboardPaste className="size-5" strokeWidth={1.75} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Pegar conversación</span>
          <span className="block truncate text-sm text-muted">Del chat de WhatsApp o Instagram al pedido</span>
        </span>
        <Sparkles className="size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
      </button>
    );
  }
  return (
    <section aria-label="Pegar conversación" className="relative rounded-2xl border border-border bg-surface p-3.5">
      <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar" className="absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-full text-muted hover:text-foreground"><X className="size-4" aria-hidden /></button>
      {paywall ? <Paywall feature="aiPasteOrder" /> : (
        <div className="flex flex-col gap-3">
          <div className="pr-10">
            <p className="font-semibold">Pega el chat del pedido</p>
            <p className="text-sm text-muted">Buru saca cliente, productos, tallas, precio y dirección. Lo revisas y guardas tú.</p>
          </div>
          <Textarea aria-label="Conversación" value={text} onChange={(e) => setText(e.target.value)} className="min-h-36" maxLength={24000}
            placeholder={"Marta: Hola! Quiero la camiseta en M y dos sudaderas en L\nYo: Son 22 € y 39 € cada una\nMarta: Hecho el bizum 👍"} />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          {pending ? (
            <div className="flex min-h-12 items-center justify-center gap-2 text-sm text-muted" role="status"><Thinking /> Leyendo la conversación…</div>
          ) : (
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={fromClipboard} className="min-h-12">Pegar</Button>
              <Button type="button" onClick={run} disabled={text.trim().length < 10} className="min-h-12 flex-1">Rellenar pedido</Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
