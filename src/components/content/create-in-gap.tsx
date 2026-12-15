"use client";

import { CalendarPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { createDraft } from "@/app/(app)/redes/actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

const label = (day: string) => {
  const names = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
  const dow = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
  return `${names[dow]} ${+day.slice(8, 10)}/${+day.slice(5, 7)}`;
};

/** «Crear en el primer hueco»: borrador con fecha ese día (a las 12:00) y se abre para rellenarlo. */
export function CreateInGap({ day, businessId, basePath, variant = "primary" }: { day: string; businessId: string | null; basePath: string; variant?: "primary" | "secondary" }) {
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
      <CalendarPlus className="size-4" aria-hidden /> Crear para el {label(day)}
    </Button>
  );
}
