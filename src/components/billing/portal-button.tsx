"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { openPortal } from "@/app/(app)/planes/actions";

/** «Gestionar suscripción»: abre el portal del cliente de Stripe (cambiar de plan o tarjeta, facturas, cancelar). */
export function PortalButton({ label = "Gestionar suscripción" }: { label?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1">
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await openPortal(); if (r && !r.ok) setError(r.error); })}
        className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface px-4 text-[15px] font-semibold disabled:opacity-60">
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}{label}
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
