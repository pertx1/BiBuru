import { Settings } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty/empty-state";
import { getContext } from "@/lib/context";
import { addMonths, nowLocal, startOfMonth } from "@/lib/dates";
import { getBudget } from "@/lib/ai/run";
import { microsToEuros } from "@/lib/ai/pricing";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/**
 * Aviso del gasto de IA: desde el 80 % del presupuesto mensual (y al 100 %, cuando se pausa).
 * `variant="rest"` (Bandeja): al 100 % se enseña «La IA descansa» (pantallas-b/100) en corto: el gasto por función ya está en Ajustes.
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
    return (
      <section role="status" className="mb-6 rounded-xl border border-border bg-surface px-4 pt-5 pb-4">
        <EmptyState size="inline" buru="sleep" title="La IA descansa hasta el" highlight={`1 de ${MONTHS[Number(next.slice(5, 7)) - 1]}`}
          text={`Has usado los ${eur(b.budgetMicros)} de este mes. Las capturas llegan sin propuesta: clasifícalas tú con un toque. Lo demás funciona igual.`}
          secondary={{ label: "Subir el tope en Ajustes", href: "/ajustes#funciones", icon: <Settings className="size-4" aria-hidden /> }} />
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
