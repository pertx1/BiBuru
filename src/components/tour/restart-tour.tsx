"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { PlayCircle } from "lucide-react";
import { restartTour } from "@/app/(app)/tour-actions";
import { useToast } from "@/components/ui/toast";

/** Ajustes › «Ver el tutorial otra vez»: vuelve a Inicio y Buru empieza el recorrido desde el principio. */
export function RestartTourButton() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">Buru te enseña de nuevo dónde está cada cosa, según lo que haces.</p>
      <button type="button" disabled={pending} className="press inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-border bg-surface px-4 text-sm font-semibold disabled:opacity-60 md:min-h-9"
        onClick={() => start(async () => {
          const r = await restartTour();
          if (!r.ok) { toast({ message: r.error }); return; }
          router.push("/");
          router.refresh();
        })}>
        <PlayCircle className="size-4" strokeWidth={1.75} aria-hidden /> Ver el tutorial otra vez
      </button>
    </div>
  );
}
