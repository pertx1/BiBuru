import { Settings } from "lucide-react";
import Link from "next/link";
import { EmptyChecks, EmptyState } from "@/components/empty/empty-state";
import { getContext } from "@/lib/context";
import { addMonths, nowLocal, startOfMonth } from "@/lib/dates";
import { getBudget } from "@/lib/ai/run";
import { microsToEuros } from "@/lib/ai/pricing";

const FEATURES: Record<string, string> = { classify: "Clasificar capturas", chat: "Chat", voice: "Dictado por voz", video: "Vídeos analizados", video_light: "Vídeos (ligero)", brief: "Resúmenes de Inicio", news: "Noticias", mail: "Correos", recategorize: "Reordenar vídeos" };
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/**
 * Aviso del gasto de IA: desde el 80 % del presupuesto mensual (y al 100 %, cuando se pausa).
 * `variant="rest"` (Bandeja): al 100 % se enseña la pantalla «La IA descansa» (pantallas-b/100) con el gasto por función.
 */
export async function BudgetBanner({ variant = "banner" }: { variant?: "banner" | "rest" } = {}) {
  let tz = "Europe/Madrid";
  let b: Awaited<ReturnType<typeof getBudget>> | null = null;
  try {
    const { supabase, workspaceId, userId, timezone } = await getContext();
    tz = timezone;
    const { data: p } = await supabase.from("profiles").select("ai_monthly_budget_cents").eq("user_id", userId).maybeSingle();
    b = await getBudget({ supabase, workspaceId, timezone, budgetCents: p?.ai_monthly_budget_cents ?? 1000 });
  } catch {
    return null;
  }
  if (b.level === "ok") return null;
  const eur = (m: number) => microsToEuros(m).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
  if (variant === "rest" && b.level === "blocked") {
    const next = addMonths(startOfMonth(nowLocal(new Date(), tz).date), 1);
    const top = [...b.byFeature].sort((x, y) => y.costMicros - x.costMicros).filter((f) => f.costMicros > 0).slice(0, 3);
    return (
      <section role="status" className="mb-6 rounded-xl border border-border bg-surface px-4 pt-5 pb-4">
        <EmptyState size="inline" buru="sleep" title="La IA descansa hasta el" highlight={`1 de ${MONTHS[Number(next.slice(5, 7)) - 1]}`}
          text={`Has usado los ${eur(b.budgetMicros)} de este mes. Todo lo demás sigue funcionando igual.`}
          secondary={{ label: "Subir el tope en Ajustes", href: "/ajustes", icon: <Settings className="size-4" aria-hidden /> }}>
          {top.length > 0 && (
            <dl className="ruled-soft rounded-2xl border border-border bg-surface px-4">
              {top.map((f) => <div key={f.feature} className="flex min-h-11 items-center justify-between gap-3 text-[15px]"><dt>{FEATURES[f.feature] ?? f.feature}</dt><dd className="num font-semibold">{eur(f.costMicros)}</dd></div>)}
            </dl>
          )}
          <EmptyChecks title="Mientras tanto" items={["Las capturas llegan a la bandeja sin propuesta", "Las clasificas tú con un toque: tarea o nota", "Apuntar, programar y publicar funciona igual"]} />
        </EmptyState>
      </section>
    );
  }
  return (
    <div role="status" className={`mb-4 rounded-xl border px-4 py-3 text-sm ${b.level === "blocked" ? "border-danger/40 bg-danger/5" : "border-border bg-fill"}`}>
      {b.level === "blocked"
        ? <>Has llegado al presupuesto de IA de este mes ({eur(b.budgetMicros)}). El chat, el dictado y el análisis de vídeo se pausan hasta el mes que viene; la captura sigue funcionando. </>
        : <>Llevas gastado el {Math.round(b.pct)} % del presupuesto de IA ({eur(b.spentMicros)} de {eur(b.budgetMicros)}). </>}
      <Link href="/ajustes" className="font-medium text-accent underline">Ver consumo</Link>
    </div>
  );
}
