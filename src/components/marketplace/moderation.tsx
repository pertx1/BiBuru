"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moderateBrand } from "@/app/(app)/ofertas/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { BRAND_STATUS_LABEL, type BrandStatus } from "@/lib/marketplace/catalog";

type Row = { id: string; name: string; website: string | null; instagram: string | null; about: string | null; contact_email: string | null; country: string | null; city: string | null; status: string; review_note: string | null };

/** Aprobar o rechazar marcas (solo el dueño; la acción lo vuelve a comprobar). */
export function Moderation({ items }: { items: Row[] }) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const go = (id: string, approve: boolean) => start(async () => {
    const r = await moderateBrand({ brandId: id, approve, note: notes[id] });
    toast({ message: r.ok ? (approve ? "Marca aprobada" : "Marca rechazada") : r.error });
    if (r.ok) router.refresh();
  });
  return (
    <ul className="flex max-w-xl flex-col gap-3">
      {items.map((b) => (
        <li key={b.id} className="rounded-[20px] border border-border bg-surface p-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate font-semibold">{b.name}</p>
            <span className="shrink-0 text-xs text-muted">{BRAND_STATUS_LABEL[b.status as BrandStatus] ?? b.status}</span>
          </div>
          <p className="mt-1 break-words text-sm text-muted">
            {[b.website, b.instagram && `@${b.instagram}`, b.contact_email, [b.city, b.country].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "Sin web ni redes"}
          </p>
          {b.about && <p className="mt-2 text-[15px]">{b.about}</p>}
          {b.review_note && <p className="mt-2 text-sm text-muted">Nota anterior: {b.review_note}</p>}
          <Input className="mt-3" aria-label={`Nota para ${b.name} (si la rechazas)`} placeholder="Motivo si la rechazas (lo verá la marca)" maxLength={300}
            value={notes[b.id] ?? ""} onChange={(e) => setNotes({ ...notes, [b.id]: e.target.value })} />
          <div className="mt-3 flex gap-2">
            <Button type="button" variant="secondary" disabled={pending} className="flex-1" onClick={() => go(b.id, false)}>Rechazar</Button>
            <Button type="button" disabled={pending} className="flex-1" onClick={() => go(b.id, true)}>Aprobar</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
