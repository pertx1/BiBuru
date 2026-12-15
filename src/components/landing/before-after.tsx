import { Check, FileSpreadsheet, MessageCircle, StickyNote } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Antes y después: «4 chats + Excel + notas» frente a «1 app». Ejemplo inventado; la columna de BiBuru solo usa lo que existe
 * (lista de pedidos con canal y estado de pago, «Me deben»). Aparece al hacer scroll (data-reveal); sin JS se ve tal cual.
 */
const MESS = [
  { icon: MessageCircle, title: "Instagram", line: "«¿Sigue disponible la sudadera?»", r: "-4deg" },
  { icon: MessageCircle, title: "WhatsApp", line: "«Te hago Bizum mañana 🙏»", r: "3deg" },
  { icon: FileSpreadsheet, title: "Excel", line: "pedidos_v3.xlsx", r: "-2deg" },
  { icon: StickyNote, title: "Notas", line: "Carlos ¿me pagó? 32 € creo", r: "4deg" },
] as const;

const ROWS = [
  { who: "Lucía M.", what: "Instagram · Sudadera", total: "24,00 €", paid: true },
  { who: "Carlos P.", what: "WhatsApp · Chaqueta", total: "32,00 €", paid: false },
  { who: "Marta R.", what: "Vinted · Zapatillas", total: "65,00 €", paid: true },
] as const;

export function BeforeAfter({ title = "De cuatro sitios a uno." }: { title?: string }) {
  return (
    <section className="py-14 md:py-24">
      <h2 className="max-w-[18ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]" data-reveal="">{title}</h2>
      <div className="mt-10 grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="rounded-3xl border border-border bg-fill p-5 md:p-7" data-reveal="left">
          <p className="text-lg font-semibold">Antes: 4 chats + Excel + notas</p>
          <p className="mt-1 text-base text-muted">Cada pedido en un sitio distinto y la duda de quién te ha pagado.</p>
          <ul className="lp-mess mt-6 grid grid-cols-2 gap-3">
            {MESS.map((m) => (
              <li key={m.title} className="rounded-2xl border border-border bg-surface p-3" style={{ "--r": m.r } as React.CSSProperties}>
                <p className="flex items-center gap-1.5 text-sm text-muted"><m.icon className="size-4" aria-hidden />{m.title}</p>
                <p className="mt-1 break-words text-[15px] font-medium leading-snug">{m.line}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-surface p-5 md:p-7" data-reveal="right">
          <p className="text-lg font-semibold">Con BiBuru: 1 app</p>
          <p className="mt-1 text-base text-muted">Cada pedido con su canal, su estado y lo que falta por cobrar.</p>
          <ul className="mt-6 flex flex-col gap-2">
            {ROWS.map((r) => (
              <li key={r.who} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-2.5">
                <span className="min-w-0 flex-1"><span className="block font-semibold">{r.who}</span><span className="block truncate text-sm text-muted">{r.what}</span></span>
                <span className="text-right">
                  <span className="num block text-sm font-semibold">{r.total}</span>
                  <span className={cn("mt-0.5 inline-flex items-center gap-1 rounded-full px-2 text-sm font-medium", r.paid ? "bg-[var(--color-green-soft)] text-[var(--color-green)]" : "bg-fill-strong")}>
                    {r.paid && <Check className="size-3.5" aria-hidden />}{r.paid ? "Cobrado" : "Debe 32,00 €"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center justify-between rounded-2xl bg-fill px-3 py-2.5 text-base"><span className="text-muted">Me deben</span><span className="font-semibold">32,00 € · Carlos P.</span></p>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted">Ejemplo con datos inventados.</p>
    </section>
  );
}
