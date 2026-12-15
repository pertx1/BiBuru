"use client";

import { CalendarPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { createDraft } from "@/app/(app)/redes/actions";
import { Button } from "@/components/ui/button";
import { addDays } from "@/lib/dates";
import { useToast } from "@/components/ui/toast";

/** «hoy», «mañana» o «el vie 18/12». */
const label = (day: string, today?: string) => {
  if (today && day === today) return "hoy";
  if (today && day === addDays(today, 1)) return "mañana";
  const names = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
  const dow = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return `el ${names[dow]} ${+day.slice(8, 10)}/${+day.slice(5, 7)}`;
};

/** «Crear en el primer hueco»: borrador con fecha ese día (a las 12:00) y se abre para rellenarlo. */
export function CreateInGap({ day, today, businessId, basePath, variant = "primary" }: { day: string; today?: string; businessId: string | null; basePath: string; variant?: "primary" | "secondary" }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, start] = useTransition();
  return (
    <Button type="button" variant={variant} disabled={busy}
      onClick={() => start(async () => {
        const r = await createDraft({ businessId, day });
        if (!r.ok) { toast({ message: r.error }); return; }
        router.push(`${basePath}${basePath.includes("?") ? "&" : "?"}vista=contenido&abrir=${r.id}`);
      })}>
      <CalendarPlus className="size-4" aria-hidden /> Crear para {label(day, today)}
    </Button>
  );
}
