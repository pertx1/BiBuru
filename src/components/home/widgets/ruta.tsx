import Link from "next/link";
import { ChevronRight, Sparkles } from "lucide-react";
import { StreakCard } from "@/components/ruta/streak-card";
import { getContext } from "@/lib/context";
import { loadRuta } from "@/lib/ruta/service";
import { WidgetCard } from "../widget-card";
import type { WidgetProps } from "../types";

/** «Tu ruta»: racha (con los puntos de la semana), progreso y la siguiente misión. */
export async function RutaWidget({ w }: WidgetProps) {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  const d = await loadRuta({ db: supabase, workspaceId, userId, timezone });
  const v = d.view;
  return (
    <WidgetCard title={`Tu ruta · ${v.route.short}`} href="/ruta">
      <div className={w.size === "l" ? "grid gap-4 sm:grid-cols-2" : "flex flex-col gap-3"}>
        <StreakCard streak={d.streak} best={d.streak.bestEver} compact />
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-fill" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v.pct} aria-label="Progreso de la ruta">
              <div className="key-primary h-full rounded-full" style={{ width: `${v.pct}%` }} />
            </div>
            <span className="num text-xs text-muted">{v.done}/{v.total}</span>
          </div>
          {v.next ? (
            <Link href={`/ruta/${v.next.id}`} className="flex min-h-11 items-center gap-3 rounded-2xl border border-border bg-surface-2 p-3">
              <Sparkles className="size-5 shrink-0 text-accent" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-muted">Siguiente misión</span>
                <span className="block truncate text-sm font-medium">{v.next.title}</span>
              </span>
              <ChevronRight className="size-4 text-muted" aria-hidden />
            </Link>
          ) : <p className="text-sm text-muted">Ruta terminada. ¡Bien hecho!</p>}
        </div>
      </div>
    </WidgetCard>
  );
}
