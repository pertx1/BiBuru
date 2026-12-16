import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/empty/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { addDays, formatDate, todayISO } from "@/lib/dates";
import { formatPercent } from "@/lib/calculators/common";
import { FUNNEL_EVENTS, FUNNEL_LABEL, summarize, type DailyRow } from "@/lib/funnel/events";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata = { title: "Embudo" };

const RANGES = [{ id: "7", label: "7 días" }, { id: "30", label: "30 días" }, { id: "90", label: "90 días" }] as const;
const SHORT: Record<(typeof FUNNEL_EVENTS)[number], string> = { landing_view: "Visitas", test_start: "Test", test_done: "Test hecho", signup_click: "Clic", signup: "Cuentas", first_action: "1.ª acción" };

/**
 * Panel del dueño: el embudo de la web pública (personas distintas por día y fuente). Lee con la clave de servicio
 * (`funnel_daily`) tras comprobar que es el dueño; la tabla no es visible para la app.
 */
export default async function EmbudoPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  if (!(await isOwner())) redirect("/");
  const sp = await searchParams;
  const dias = RANGES.find((r) => r.id === sp.dias)?.id ?? "30";
  const to = todayISO();
  const from = addDays(to, -(Number(dias) - 1));
  let rows: DailyRow[] = [];
  let failed = false;
  try {
    const { data, error } = await createAdminClient().rpc("funnel_daily", { p_from: from, p_to: to });
    if (error) throw new Error(error.message);
    rows = (data ?? []).map((r) => ({ day: r.day, source: r.source, event: r.event, people: Number(r.people) }));
  } catch (e) {
    console.error("[embudo]", e instanceof Error ? e.message : e);
    failed = true;
  }
  const s = summarize(rows);

  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader title="Embudo" subtitle="Visitas de la web pública hasta la primera acción en la app. Personas distintas (navegadores), sin cookies de terceros." />
      <nav className="flex gap-2" aria-label="Periodo">
        {RANGES.map((r) => (
          <Link key={r.id} href={`?dias=${r.id}`} aria-current={r.id === dias ? "page" : undefined}
            className={cn("inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium md:min-h-10", r.id === dias ? "border-accent bg-accent text-accent-foreground" : "border-border bg-surface")}>{r.label}</Link>
        ))}
      </nav>
      {failed ? (
        <EmptyState size="inline" buru="offline" title="No se pudo" highlight="leer el embudo" text="Revisa la clave de servicio de Supabase en el servidor e inténtalo de nuevo." />
      ) : rows.length === 0 ? (
        <EmptyState size="inline" buru="sleep" title="Aún no hay" highlight="visitas" text="En cuanto alguien abra una landing (/conoce, /vende, /tiendas…), aparecerá aquí con su fuente." />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-6">
            {FUNNEL_EVENTS.map((e) => (
              <div key={e} className="rounded-2xl border border-border bg-surface p-4">
                <dt className="text-sm text-muted">{FUNNEL_LABEL[e]}</dt>
                <dd className="mt-1 font-display text-3xl tabular-nums">{s.totals[e].toLocaleString("es-ES")}</dd>
              </div>
            ))}
          </dl>
          {s.conversionBp !== null && <p className="text-muted">De visita a cuenta: <strong className="num text-foreground">{formatPercent(s.conversionBp)}</strong></p>}
          <Table title="Por fuente" first="Fuente" rows={s.sources.map(([k, v]) => [k, v])} />
          <Table title="Por día" first="Día" rows={s.days.map(([k, v]) => [formatDate(k), v])} />
        </>
      )}
    </div>
  );
}

function Table({ title, first, rows }: { title: string; first: string; rows: [string, Record<(typeof FUNNEL_EVENTS)[number], number>][] }) {
  return (
    <section>
      <h2 className="mb-3 font-display text-2xl">{title}</h2>
      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[34rem] text-sm">
          <thead><tr className="text-left text-muted">
            <th scope="col" className="p-3 font-medium">{first}</th>
            {FUNNEL_EVENTS.map((e) => <th key={e} scope="col" className="p-3 text-right font-medium">{SHORT[e]}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(([k, v]) => (
              <tr key={k} className="border-t border-border">
                <th scope="row" className="p-3 text-left font-medium">{k}</th>
                {FUNNEL_EVENTS.map((e) => <td key={e} className="num p-3 text-right">{v[e] || "·"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
