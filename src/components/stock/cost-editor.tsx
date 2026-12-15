"use client";

import { Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setStockCost } from "@/app/(app)/negocios/stock-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { formatEUR, toCents } from "@/lib/money";

/** Coste por unidad de un artículo de «Sin moverse»: «sin coste» o el importe, y al tocar se edita en línea (vacío = quitarlo). */
export function CostEditor({ businessId, itemKey, label, cost, fromProduct }: { businessId: string; itemKey: string; label: string; cost: number | null; fromProduct: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(cost != null && !fromProduct ? (cost / 100).toLocaleString("es-ES", { minimumFractionDigits: 2 }) : "");
  const [busy, start] = useTransition();

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} aria-label={`Coste por unidad de ${label}`}
        className="inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-xs text-muted hover:bg-fill hover:text-foreground md:min-h-8">
        {cost == null ? "sin coste" : `${formatEUR(cost)}/u${fromProduct ? " (producto)" : ""}`}
        <Pencil className="size-3" aria-hidden />
      </button>
    );
  }
  const save = () => {
    const cents = value.trim() === "" ? null : toCents(value);
    if (cents !== null && (cents < 0 || cents > 10_000_000)) { toast({ message: "Pon un coste válido (p. ej. 4,50)" }); return; }
    if (value.trim() !== "" && cents === null) { toast({ message: "Pon un coste válido (p. ej. 4,50)" }); return; }
    start(async () => {
      const r = await setStockCost({ businessId, key: itemKey, costCents: cents });
      if (!r.ok) { toast({ message: r.error }); return; }
      setEditing(false);
      router.refresh();
    });
  };
  return (
    <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); save(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setEditing(false); } }}>
      <label className="sr-only" htmlFor={`cost-${itemKey}`}>Coste por unidad de {label} (€)</label>
      <Input id={`cost-${itemKey}`} inputMode="decimal" autoFocus placeholder="€/u" value={value} onChange={(e) => setValue(e.target.value)} className="w-24" />
      <Button type="submit" variant="secondary" disabled={busy} className="px-3">Guardar</Button>
    </form>
  );
}
