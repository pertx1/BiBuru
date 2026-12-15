"use client";

import { AtSign, Mail, MessageCircle, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markReminded } from "@/app/(app)/negocios/payments-actions";
import { buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { formatEUR } from "@/lib/money";
import {
  contactOf, igUser, instagramUrl, lastReminder, mailtoUrl, reminderMessage, reminderSubject, remindedLabel, waPhone, whatsappUrl,
  type ReminderOrder,
} from "@/lib/orders/reminder";
import { cn } from "@/lib/utils";

export type RemindOrder = ReminderOrder & { id: string };

/**
 * «Recordar pago»: hoja con un mensaje listo y editable y tres formas de enviarlo (WhatsApp, Instagram, correo).
 * Al pulsar cualquiera se apunta la fecha del recordatorio en los pedidos (`orders.last_reminder_at`).
 */
export function RemindPaymentButton({ customer, orders, businessName, paymentNote, compact = false, className }: {
  customer: string | null; orders: RemindOrder[]; businessName?: string | null; paymentNote?: string | null;
  /** Solo el icono (filas estrechas, p. ej. el widget de Inicio). */
  compact?: boolean; className?: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [lastAt, setLastAt] = useState<string | null>(() => lastReminder(orders));
  const [, start] = useTransition();
  const due = orders.filter((o) => o.due_cents > 0);
  if (!due.length) return null;
  const total = due.reduce((s, o) => s + o.due_cents, 0);
  const contact = contactOf(due);
  const who = customer?.trim() || "Sin cliente";
  const reminded = remindedLabel(lastAt);
  const input = { customer, businessName, paymentNote, orders: due };

  const openSheet = () => { setText(reminderMessage(input)); setOpen(true); };
  const record = () => start(async () => {
    const r = await markReminded(due.map((o) => o.id));
    if (r.ok && r.at) { setLastAt(r.at); router.refresh(); }
  });
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); toast({ message: "Mensaje copiado: pégalo en el chat de Instagram" }); }
    catch { toast({ message: "No se pudo copiar: selecciona el texto y cópialo a mano" }); }
  };
  // Tres losetas en una fila (antes tres botones a lo ancho apilados).
  const btn = cn(buttonVariants({ variant: "secondary" }), "min-h-16 flex-col gap-1 rounded-2xl px-1 text-sm");

  return (
    <>
      <span className={cn("inline-flex flex-col items-start gap-0.5", className)}>
        <button type="button" onClick={openSheet} aria-label={compact ? `Recordar pago a ${who}` : undefined} title={compact ? (reminded ?? "Recordar pago") : undefined}
          className={compact
            ? "flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-fill hover:text-foreground md:size-9"
            : buttonVariants({ variant: "secondary" })}>
          <Send className="size-4" aria-hidden />{!compact && " Recordar pago"}
        </button>
        {!compact && reminded && <span className="text-xs text-muted" suppressHydrationWarning>{reminded}</span>}
      </span>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Recordar pago · ${who}`}>
        {open && (
          <div className="flex flex-col gap-3">
            <p className="text-sm">Pendiente: <strong className="tabular-nums text-bad">{formatEUR(total)}</strong>{due.length > 1 && ` en ${due.length} pedidos`}
              {reminded && <span className="text-muted" suppressHydrationWarning> · {reminded}</span>}</p>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Mensaje (puedes cambiarlo)
              <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1500} className="min-h-52 font-normal md:min-h-44" />
            </label>
            {!paymentNote?.trim() && <p className="text-xs text-muted">Consejo: pon «Cómo pagarme» (Bizum, IBAN…) en Editar negocio y saldrá en el mensaje.</p>}
            <div className="grid grid-cols-3 gap-2">
              <a href={whatsappUrl(contact.phone, text)} target="_blank" rel="noopener noreferrer" onClick={record} className={btn}>
                <MessageCircle className="size-5" aria-hidden />WhatsApp
              </a>
              <a href={instagramUrl(contact.instagram)} target="_blank" rel="noopener noreferrer" onClick={() => { void copy(); record(); }} className={btn}>
                <AtSign className="size-5" aria-hidden />Instagram
              </a>
              <a href={mailtoUrl(contact.email, reminderSubject(input), text)} onClick={record} className={btn}>
                <Mail className="size-5" aria-hidden />Correo
              </a>
            </div>
            <ul className="text-xs text-muted">
              <li>{waPhone(contact.phone) ? `WhatsApp: al ${contact.phone}.` : "WhatsApp: sin teléfono en el pedido, elegirás el contacto."}</li>
              <li>{igUser(contact.instagram) ? `Instagram: se copia el mensaje y se abre el chat con @${igUser(contact.instagram)}.` : "Instagram: se copia el mensaje y se abren tus mensajes."}</li>
              <li>{contact.email ? `Correo: a ${contact.email}.` : "Correo: sin correo en el pedido, lo escribes tú."}</li>
            </ul>
          </div>
        )}
      </Sheet>
    </>
  );
}
