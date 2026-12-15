import Link from "next/link";
import { CalendarClock, ChevronRight, CircleCheck, Euro, Shirt } from "lucide-react";
import { Buru } from "@/components/brand/buru";
import { getContext } from "@/lib/context";
import { firstName, greetingActions, greetingMood, greetingPieces, salutation, type GreetingAction } from "@/lib/home/greeting";
import { formatEUR } from "@/lib/money";
import { inQuietHours } from "@/lib/notifications/planning";
import { listDueOrders } from "@/lib/orders/data";
import { debtors, receivables } from "@/lib/orders/payments";
import { getNow, listTasks } from "@/lib/tasks/data";
import { cn } from "@/lib/utils";

const ICON: Record<GreetingAction["kind"], typeof Shirt> = { orders: Shirt, debt: Euro, task: CircleCheck, post: CalendarClock };
/** € sin decimales si son redondos (como en la maqueta: «90 €», «45 €»). */
const euros = (c: number) => formatEUR(c).replace(/,00(?=\s*€)/, "");

/**
 * «Buru saluda» (pantallas-a/002): Buru con el resumen del día en un bocadillo y «Empieza por aquí» con hasta tres acciones
 * (pedidos sin hacer, quién debe más, la primera tarea o lo siguiente que se publica). Duerme en horas de silencio y se
 * sorprende si hoy han entrado pedidos. Cifras de siempre: pedidos, `listDueOrders` y las tareas de Hoy.
 */
export async function BuruGreeting() {
  const { supabase, workspaceId, displayName, userId } = await getContext();
  const now = await getNow();
  const [toMakeQ, newQ, tasks, due, postQ, prof] = await Promise.all([
    supabase.from("orders").select("business_id, order_date", { count: "exact" }).eq("workspace_id", workspaceId).eq("status", "sin_hacer").order("order_date").limit(1),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId).eq("order_date", now.date),
    listTasks("hoy").catch(() => []),
    listDueOrders().catch(() => []),
    supabase.from("social_posts").select("id, title, caption, scheduled_at").eq("workspace_id", workspaceId).eq("status", "programada").gte("scheduled_at", new Date().toISOString()).order("scheduled_at").limit(1),
    supabase.from("profiles").select("quiet_hours_start, quiet_hours_end").eq("user_id", userId).maybeSingle(),
  ]);
  const oldest = toMakeQ.data?.[0];
  const r = receivables(due, now.date);
  const top = debtors(due, now.date)[0];
  const pending = tasks.filter((t) => t.status !== "done");
  const post = postQ.data?.[0];
  const facts = {
    toMake: toMakeQ.count ?? 0, oldestToMake: oldest?.order_date ?? null,
    tasks: pending.length, firstTask: pending[0] ? { id: pending[0].id, title: pending[0].title } : null,
    dueCents: r.totalCents,
    topDebtor: top ? { customer: top.customer, dueCents: top.dueCents, days: top.oldestDays, href: `/negocios/${top.orders[0].business_id}/pedidos?vista=deudas` } : null,
    nextPost: post?.scheduled_at ? { id: post.id, title: post.title || post.caption?.slice(0, 60) || "Publicación programada", when: whenText(post.scheduled_at, now.timezone, now.date) } : null,
    ordersHref: oldest ? `/negocios/${oldest.business_id}/pedidos?estado=sin_hacer` : "/negocios",
  };
  const quiet = !!prof.data && inQuietHours(now.time, String(prof.data.quiet_hours_start).slice(0, 5), String(prof.data.quiet_hours_end).slice(0, 5));
  const mood = greetingMood({ quiet, newOrdersToday: newQ.count ?? 0 });
  const actions = greetingActions(facts, now.date, euros);
  const name = firstName(displayName);
  return (
    <section aria-label="Resumen de hoy" className="flex flex-col gap-3">
      <div className="flex items-center gap-3 md:gap-5">
        <Buru size={100} mood={mood} priority className="-my-2" />
        <p className="buru-bubble min-w-0 flex-1 rounded-[22px] border border-border bg-surface px-4 py-3 text-[17px] leading-snug md:max-w-xl md:px-5 md:py-4 md:text-lg">
          <strong className="font-semibold">{salutation(now.time)}{name ? `, ${name}` : ""}.</strong>{" "}
          {greetingPieces(facts, euros).map((p, i) => p.strong ? <strong key={i} className={cn("font-semibold", p.strong === "bad" ? "text-bad" : "text-[var(--accent-text)]")}>{p.text}</strong> : <span key={i}>{p.text}</span>)}
        </p>
      </div>
      {actions.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Empieza por aquí</h2>
          <ul className="grid gap-2 md:grid-cols-3 md:gap-3">
            {actions.map((a, i) => {
              const Icon = ICON[a.kind];
              return (
                <li key={a.key} className="anim-rise" style={{ "--i": i + 1 } as React.CSSProperties}>
                  <Link href={a.href} className="press flex min-h-16 items-center gap-3 rounded-[20px] border border-border bg-surface px-3.5 py-3 md:h-full">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-fill text-[var(--accent-text)]" aria-hidden><Icon className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{a.title}</span>
                      <span className="block truncate text-[13px] text-muted">{a.sub}</span>
                    </span>
                    {a.value ? <span className={cn("shrink-0 text-xl font-semibold tabular-nums tracking-[-0.03em]", a.tone === "bad" && "text-bad")}>{a.value}</span> : <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

/** «hoy · 18:00», «mañana · 09:30» o «mié 17/12 · 13:00» en la zona del perfil. */
function whenText(iso: string, timeZone: string, today: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const time = d.toLocaleTimeString("es-ES", { timeZone, hour: "2-digit", minute: "2-digit" });
  const tomorrow = new Date(`${today}T12:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (day === today) return `Hoy a las ${time}`;
  if (day === tomorrow.toISOString().slice(0, 10)) return `Mañana a las ${time}`;
  return `${d.toLocaleDateString("es-ES", { timeZone, weekday: "short", day: "2-digit", month: "2-digit" })} · ${time}`;
}

/** Hueco mientras carga (mismo alto aproximado: no salta). */
export function BuruGreetingSkeleton() {
  return (
    <div className="flex items-center gap-3" aria-busy="true" aria-label="Cargando el resumen">
      <Buru size={100} mood="think" className="-my-2" />
      <div className="skeleton h-20 flex-1 rounded-[22px]" />
    </div>
  );
}
