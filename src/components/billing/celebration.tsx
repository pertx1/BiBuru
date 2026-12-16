"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { X } from "lucide-react";
import { Buru } from "@/components/brand/buru";
import { dismissCelebration } from "@/app/(app)/planes/actions";

/**
 * Primer logro durante la prueba de quien empieza de cero: Buru lo celebra UNA vez y cuenta que la prueba de Max termina.
 * `price` llega ya formateado desde PLANS (nunca escrito a mano).
 */
export function TrialCelebration({ price }: { price: string }) {
  const [open, setOpen] = useState(true);
  const [, start] = useTransition();
  if (!open) return null;
  const close = () => { setOpen(false); start(() => dismissCelebration()); };
  return (
    <section role="status" className="anim-pop relative mb-5 flex items-center gap-4 rounded-[22px] border border-accent bg-surface p-4 pr-12">
      <Buru size={72} mood="surprise" />
      <div className="min-w-0">
        <p className="font-display text-[1.375rem] leading-tight">¡Primera venta!</p>
        <p className="mt-0.5 text-[15px] text-muted">Tu prueba de Max termina aquí. Sigue con todo desde {price} al mes.</p>
        <Link href="/planes" onClick={close} className="key-primary press mt-3 inline-flex min-h-11 items-center rounded-full px-5 text-[15px] font-semibold">Ver planes</Link>
      </div>
      <button type="button" onClick={close} aria-label="Cerrar" className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full text-muted"><X className="size-5" aria-hidden /></button>
    </section>
  );
}
