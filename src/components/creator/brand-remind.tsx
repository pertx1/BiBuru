"use client";

import { AtSign, Mail, MessageCircle, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markDealReminded } from "@/app/(app)/redes/collab-actions";
import { buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { brandReminderMessage, brandReminderSubject, brandRemindedLabel, type DeliverableKind } from "@/lib/collabs/status";
import { formatEUR } from "@/lib/money";
import { igUser, instagramUrl, mailtoUrl, waPhone, whatsappUrl } from "@/lib/orders/reminder";
import { cn } from "@/lib/utils";

export type RemindDeal = {
  id: string; brand: string; status: string; due_cents: number; expected_pay_date: string | null; last_reminder_at: string | null;
  contact_name: string | null; contact_email: string | null; contact_instagram: string | null; contact_phone: string | null;
  brand_deal_deliverables?: { kind: string }[];
};

/**
 * «Recordar pago» a una marca: mismo patrón que en los pedidos (`src/lib/orders/reminder.ts`): mensaje listo y editable,
 * WhatsApp, Instagram (se copia el texto) o correo, y «Recordado hace N días» (`brand_deals.last_reminder_at`).
 */
export function BrandRemindButton({ deal, compact = false, className }: { deal: RemindDeal; compact?: boolean; className?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [lastAt, setLastAt] = useState(deal.last_reminder_at);
  const [, start] = useTransition();
  if (deal.due_cents <= 0) return null;
  const reminded = brandRemindedLabel(lastAt);
  const openSheet = () => {
    setText(brandReminderMessage({
      brand: deal.brand, contactName: deal.contact_name, dueCents: deal.due_cents, expectedPayDate: deal.expected_pay_date, invoiced: deal.status === "facturada",
      deliverables: (deal.brand_deal_deliverables ?? []).map((d) => ({ kind: d.kind as DeliverableKind })),
    }));
    setOpen(true);
  };
  const record = () => start(async () => { const r = await markDealReminded(deal.id); if (r.ok) { setLastAt(r.at); router.refresh(); } });
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast({ message: "Mensaje copiado: pégalo en el chat de Instagram" }); }
    catch { toast({ message: "No se pudo copiar: selecciona el texto y cópialo a mano" }); }
  };
  const btn = cn(buttonVariants({ variant: "secondary" }), "min-h-16 flex-col gap-1 rounded-2xl px-1 text-sm");
  return (
    <>
      <span className={cn("inline-flex flex-col items-start gap-0.5", className)}>
        <button type="button" onClick={openSheet} aria-label={compact ? `Recordar pago a ${deal.brand}` : undefined} title={compact ? (reminded ?? "Recordar pago") : undefined}
          className={compact ? "flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-fill hover:text-foreground md:size-9" : buttonVariants({ variant: "secondary" })}>
          <Send className="size-4" strokeWidth={1.75} aria-hidden />{!compact && " Recordar pago"}
        </button>
        {!compact && reminded && <span className="text-xs text-muted" suppressHydrationWarning>{reminded}</span>}
      </span>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Recordar pago · ${deal.brand}`}>
        {open && (
          <div className="flex flex-col gap-3">
            <p className="text-sm">Te debe: <strong className="tabular-nums text-bad">{formatEUR(deal.due_cents)}</strong>
              {reminded && <span className="text-muted" suppressHydrationWarning> · {reminded}</span>}</p>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Mensaje (puedes cambiarlo)
              <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1500} className="min-h-48 font-normal md:min-h-40" />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <a href={whatsappUrl(deal.contact_phone, text)} target="_blank" rel="noopener noreferrer" onClick={record} className={btn}><MessageCircle className="size-5" strokeWidth={1.75} aria-hidden />WhatsApp</a>
              <a href={instagramUrl(deal.contact_instagram)} target="_blank" rel="noopener noreferrer" onClick={() => { void copy(); record(); }} className={btn}><AtSign className="size-5" strokeWidth={1.75} aria-hidden />Instagram</a>
              <a href={mailtoUrl(deal.contact_email, brandReminderSubject(deal.brand), text)} onClick={record} className={btn}><Mail className="size-5" strokeWidth={1.75} aria-hidden />Correo</a>
            </div>
            <ul className="text-xs text-muted">
              <li>{deal.contact_email ? `Correo: a ${deal.contact_email}.` : "Correo: sin correo de contacto, lo escribes tú."}</li>
              <li>{waPhone(deal.contact_phone) ? `WhatsApp: al ${deal.contact_phone}.` : "WhatsApp: sin teléfono, elegirás el contacto."}</li>
              <li>{igUser(deal.contact_instagram) ? `Instagram: se copia el mensaje y se abre el chat con @${igUser(deal.contact_instagram)}.` : "Instagram: se copia el mensaje y se abren tus mensajes."}</li>
            </ul>
          </div>
        )}
      </Sheet>
    </>
  );
}
