"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setOfferStatus } from "@/app/(app)/ofertas/actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import type { OfferStatus } from "@/lib/marketplace/catalog";

/** Abrir (publicar) o cerrar una oferta. */
export function OfferStatusButtons({ id, status }: { id: string; status: OfferStatus }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const go = (s: OfferStatus, msg: string) => start(async () => { const r = await setOfferStatus(id, s); toast({ message: r.ok ? msg : r.error }); if (r.ok) router.refresh(); });
  return (
    <div className="mt-3 flex gap-2">
      {status === "open"
        ? <Button type="button" variant="secondary" disabled={pending} onClick={() => go("closed", "Oferta cerrada: ya no admite solicitudes")}>Cerrar oferta</Button>
        : <Button type="button" disabled={pending} onClick={() => go("open", "Oferta publicada")}>{status === "draft" ? "Publicar" : "Volver a abrir"}</Button>}
    </div>
  );
}
