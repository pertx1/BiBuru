import { redirect } from "next/navigation";
import { CheckCircle2, CircleDashed, Download, KeyRound, Mail } from "lucide-react";
import { EmailTestButton } from "@/components/launch/email-test";
import { campaignDays, emailLimits } from "@/lib/email/budget";
import { emailProviderInfo } from "@/lib/email/providers";
import { emailPanelStats } from "@/lib/email/send";
import { EmptyState } from "@/components/empty/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { LaunchCountdown } from "@/components/launch/countdown";
import { LaunchNowButton, LaunchSettings } from "@/components/launch/launch-settings";
import { addDays, formatDate, todayISO } from "@/lib/dates";
import { isMode, launchMoment, MODE_LABEL, type BillingMode } from "@/lib/launch/phase";
import { getLaunch } from "@/lib/launch/server";
import { launchChecklist, waitlistSummary, type WaitDailyRow } from "@/lib/launch/stats";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn } from "@/lib/utils";

export const metadata = { title: "Lanzamiento" };

/** Cifras con separador de miles siempre (es-ES no lo pone en 4 cifras: «3000» → «3.000»). */
const GROUP = { useGrouping: "always" } as Intl.NumberFormatOptions;

const PHASE_TEXT = {
  off: "Todo incluido: nadie tiene límites ni muros.",
  prelaunch: "Prelanzamiento: los planes se aplican y los botones de pago apuntan a la lista de espera.",
  live: "Lanzado: se puede pagar.",
} as const;

/**
 * Panel del dueño: modo de la facturación (off / prelanzamiento / lanzado), fecha de lanzamiento, «Lanzar ahora», si está la
 * clave de Stripe (sin enseñarla), la lista de espera (por día, por origen, quién invita más) con su CSV y «Antes de lanzar».
 */
export default async function LanzamientoPage() {
  if (!(await isOwner())) redirect("/");
  const launch = await getLaunch();
  const db = createAdminClient();
  const to = todayISO();
  const from = addDays(to, -29);
  let failed = false;
  let settings: { mode: BillingMode; launchAt: string | null } = { mode: launch.mode, launchAt: launch.launchAt };
  let daily: WaitDailyRow[] = [];
  let total = 0;
  let top: { code: string; email: string; invites: number; rank: number }[] = [];
  try {
    const [s, d, c, t] = await Promise.all([
      db.from("billing_settings").select("mode, launch_at").eq("id", true).maybeSingle(),
      db.rpc("waitlist_daily", { p_from: from, p_to: to }),
      db.from("waitlist").select("id", { count: "exact", head: true }),
      db.rpc("waitlist_ranking").gt("invites", 0).order("invites", { ascending: false }).order("rank").limit(10),
    ]);
    if (s.error || d.error || c.error || t.error) throw new Error((s.error ?? d.error ?? c.error ?? t.error)!.message);
    if (s.data) settings = { mode: isMode(s.data.mode) ? s.data.mode : "prelaunch", launchAt: s.data.launch_at };
    daily = (d.data ?? []).map((r) => ({ day: r.day, source: r.source, people: Number(r.people) }));
    total = c.count ?? 0;
    top = (t.data ?? []).map((r) => ({ code: r.code, email: r.email, invites: r.invites, rank: r.rank }));
  } catch (e) {
    console.error("[lanzamiento]", e instanceof Error ? e.message : e);
    failed = true;
  }
  const sum = waitlistSummary(daily);
  const mail = emailProviderInfo(process.env);
  const limits = emailLimits(process.env);
  const mailStats = await emailPanelStats(db).catch(() => null);
  const checks = launchChecklist(process.env);
  const local = settings.launchAt ? new Date(settings.launchAt) : null;
  const date = local ? todayISO(local, "Europe/Madrid") : "";
  const time = local ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(local) : "";

  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader title="Lanzamiento" subtitle="Cuándo se empieza a cobrar y quién espera. Solo lo ves tú; tu cuenta siempre tiene todo." />

      <section className="flex flex-col gap-2 rounded-[22px] border border-border bg-surface p-5" aria-label="Estado">
        <p className="text-sm text-muted">Ahora</p>
        <p className="font-display text-2xl">{PHASE_TEXT[launch.phase]}</p>
        <p className="text-[15px] text-muted">
          Modo elegido: <span className="font-semibold text-foreground">{MODE_LABEL[settings.mode]}</span> · Lanzamiento: <span className="font-semibold text-foreground">{launchMoment(settings.launchAt) ?? "sin fecha («Muy pronto»)"}</span>
          {launch.phase === "prelaunch" && settings.launchAt && <> · <LaunchCountdown launchAt={settings.launchAt} className="font-semibold text-foreground" /></>}
        </p>
        <p className="flex items-center gap-2 text-[15px]">
          <KeyRound className={cn("size-4", launch.stripeKey ? "text-good" : "text-muted")} strokeWidth={1.75} aria-hidden />
          <span>Clave de Stripe: <span className="font-semibold">{launch.stripeKey ? "puesta" : "sin poner"}</span></span>
        </p>
        <div className="mt-2"><LaunchNowButton hasKey={launch.stripeKey} /></div>
      </section>

      <section className="rounded-[22px] border border-border bg-surface p-5" aria-label="Modo y fecha">
        <h2 className="mb-3 font-display text-xl">Modo y fecha</h2>
        <LaunchSettings mode={settings.mode} date={date} time={time} />
      </section>

      <section className="flex flex-col gap-4 rounded-[22px] border border-border bg-surface p-5" aria-label="Lista de espera">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl">Lista de espera</h2>
          <a href="/lanzamiento/csv" className="press inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-[15px] font-semibold" download>
            <Download className="size-4" strokeWidth={1.75} aria-hidden />Descargar CSV
          </a>
        </div>
        {failed ? (
          <EmptyState size="inline" buru="offline" title="No se pudo" highlight="leer la lista" text="Revisa la clave de servicio de Supabase en el servidor e inténtalo de nuevo." />
        ) : total === 0 ? (
          <EmptyState size="inline" buru="sleep" title="Aún no se ha apuntado" highlight="nadie" text="Comparte /lista o cualquier landing: la franja de arriba lleva a apuntarse. En público el número solo sale desde 50." />
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <div className="rounded-2xl border border-border p-4"><dt className="text-sm text-muted">Apuntadas</dt><dd className="mt-1 font-display text-3xl tabular-nums">{total.toLocaleString("es-ES", GROUP)}</dd></div>
              <div className="rounded-2xl border border-border p-4"><dt className="text-sm text-muted">Últimos 30 días</dt><dd className="mt-1 font-display text-3xl tabular-nums">{sum.total.toLocaleString("es-ES", GROUP)}</dd></div>
            </dl>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-2 font-semibold">Por día</h3>
                <ul className="flex flex-col divide-y divide-border text-[15px]">
                  {sum.byDay.slice(0, 14).map((d) => <li key={d.day} className="flex justify-between py-2"><span>{formatDate(d.day)}</span><span className="tabular-nums">{d.people}</span></li>)}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Por origen</h3>
                <ul className="flex flex-col divide-y divide-border text-[15px]">
                  {sum.bySource.map((s) => <li key={s.source} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{s.source}</span><span className="tabular-nums">{s.people}</span></li>)}
                </ul>
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-semibold">Quién invita más</h3>
              {top.length === 0 ? <p className="text-sm text-muted">Aún nadie se ha apuntado con el enlace de otra persona.</p> : (
                <ol className="flex flex-col divide-y divide-border text-[15px]">
                  {top.map((t) => (
                    <li key={t.code} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0 truncate">{t.email}</span>
                      <span className="shrink-0 tabular-nums text-muted">{t.invites} invitadas · nº {t.rank}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </>
        )}
      </section>

      <section className="flex flex-col gap-3 rounded-[22px] border border-border bg-surface p-5" id="correo" aria-label="Correo">
        <h2 className="font-display text-xl">Correo automático</h2>
        <p className="flex items-center gap-2 text-[15px]">
          <Mail className={cn("size-4", mail.configured ? "text-good" : "text-muted")} strokeWidth={1.75} aria-hidden />
          <span>Proveedor: <span className="font-semibold">{mail.configured ? `${mail.name}, configurado` : "sin configurar"}</span>{mail.test && <span className="text-muted"> (de pruebas)</span>}</span>
        </p>
        {mail.configured && mail.from && <p className="text-sm text-muted">Remitente: <span className="break-all">{mail.from}</span></p>}
        {!mail.configured && <p className="text-sm text-muted">Sin RESEND_API_KEY y EMAIL_FROM no sale ningún correo (la app funciona igual). Pasos en docs/STRIPE.md › Correo.</p>}
        {mailStats ? (
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-2xl border border-border p-4"><dt className="text-sm text-muted">Enviados hoy</dt><dd className="mt-1 font-display text-3xl tabular-nums">{mailStats.sentToday.toLocaleString("es-ES", GROUP)}<span className="text-base text-muted"> / {limits.daily.toLocaleString("es-ES", GROUP)}</span></dd></div>
            <div className="rounded-2xl border border-border p-4"><dt className="text-sm text-muted">Este mes</dt><dd className="mt-1 font-display text-3xl tabular-nums">{mailStats.sentMonth.toLocaleString("es-ES", GROUP)}<span className="text-base text-muted"> / {limits.monthly.toLocaleString("es-ES", GROUP)}</span></dd></div>
            <div className="rounded-2xl border border-border p-4"><dt className="text-sm text-muted">En cola</dt><dd className="mt-1 font-display text-3xl tabular-nums">{mailStats.queued.toLocaleString("es-ES", GROUP)}</dd></div>
            <div className="rounded-2xl border border-border p-4"><dt className="text-sm text-muted">Fallidos (7 días)</dt><dd className="mt-1 font-display text-3xl tabular-nums">{mailStats.failed7d.toLocaleString("es-ES", GROUP)}</dd></div>
          </dl>
        ) : <p className="text-sm text-muted">No se pudieron leer las cifras del correo.</p>}
        <p className="text-sm text-muted">
          Tope diario {limits.daily.toLocaleString("es-ES", GROUP)} (se guardan {limits.reserve.toLocaleString("es-ES", GROUP)} para avisos de cobro y afiliados). Con {total.toLocaleString("es-ES", GROUP)} en la lista, la cuenta atrás tarda {campaignDays(total, limits)} {campaignDays(total, limits) === 1 ? "día" : "días"} en salir y empieza antes si hace falta.
        </p>
        <EmailTestButton disabled={!mail.configured} />
      </section>

      <section className="rounded-[22px] border border-border bg-surface p-5" aria-label="Antes de lanzar">
        <h2 className="mb-1 font-display text-xl">Antes de lanzar</h2>
        <p className="mb-3 text-sm text-muted">Se marca solo según las variables del servidor (solo si existen; nunca se enseñan). Pasos en docs/STRIPE.md.</p>
        <ul className="flex flex-col gap-2">
          {checks.map((c) => (
            <li key={c.id} className="flex items-start gap-3 text-[15px]">
              {c.ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-good" strokeWidth={1.75} aria-label="Hecho" /> : <CircleDashed className="mt-0.5 size-5 shrink-0 text-muted" strokeWidth={1.75} aria-label="Pendiente" />}
              <span className="min-w-0">
                <span className="font-semibold">{c.label}</span>{c.optional && <span className="text-muted"> (opcional)</span>}
                <span className="block text-sm text-muted">{c.hint}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
