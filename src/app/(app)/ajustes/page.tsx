import { PageHeader } from "@/components/layout/page-header";
import { RestartTourButton } from "@/components/tour/restart-tour";
import { InstallGuide } from "@/components/pwa/install-guide";
import { NotificationSettingsForm } from "@/components/notifications/notification-settings";
import { PushSetup } from "@/components/notifications/push-setup";
import { AiSettingsForm } from "@/components/ai/ai-settings";
import { BudgetBanner } from "@/components/ai/budget-banner";
import { getBudget } from "@/lib/ai/run";
import { getModelNames, hasGeminiKey } from "@/lib/ai/gemini";
import { DEFAULT_PRICES } from "@/lib/ai/pricing";
import { getContext } from "@/lib/context";
import { YoutubeSettings } from "@/components/favorites/youtube-settings";
import { PlaylistFeeds } from "@/components/favorites/playlist-feeds";
import { NavSettings } from "@/components/account/nav-settings";
import { NewsSettings, type SourceView } from "@/components/news/news-settings";
import { ensureNewsSetup } from "@/lib/news/service";
import { getUiPrefs } from "@/lib/home/prefs";
import { googleConfig } from "@/lib/favorites/youtube";
import { KeyGenerator } from "@/components/account/key-generator";
import { ProfityImport } from "@/components/account/profity-import";
import { DataSettings } from "@/components/account/data-settings";
import { WidgetSetup } from "@/components/account/widget-setup";
import { ClaudeConnector } from "@/components/account/claude-connector";
import { AiConnector } from "@/components/account/ai-connector";
import { Paywall } from "@/components/billing/paywall";
import { getEntitlements } from "@/lib/billing/entitlements-server";
import { headers } from "next/headers";
import { LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { SocialSettings } from "@/components/social/social-settings";
import { UnassignedAccounts } from "@/components/account/unassigned-accounts";
import { ReviewSettings } from "@/components/review/review-settings";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/login/actions";
import { isOwnerEmail } from "@/lib/owner";
import { AboutYouForm } from "@/components/account/about-you";
import { AGE_RANGE_IDS, HEARD_FROM_IDS, type AgeRange, type HeardFrom } from "@/lib/onboarding/catalog";
import { defaultTabsFor, sectionsFor } from "@/lib/features";
import { getFeatures } from "@/lib/features-server";
import { BlockIndex, BusinessList, ProfileCard } from "@/components/settings/overview";
import { KINDS } from "@/lib/onboarding/catalog";
import { PlanCard } from "@/components/billing/plan-card";
import Link from "next/link";
import { BrandEntry } from "@/components/marketplace/brand-entry";
import { getMyBrand } from "@/lib/marketplace/service";
import type { BrandStatus } from "@/lib/marketplace/catalog";

export const metadata = { title: "Ajustes" };

async function widgetStatus() {
  const [{ supabase, workspaceId }, h] = await Promise.all([getContext(), headers()]);
  const { data } = await supabase.from("widget_tokens").select("created_at, last_used_at").eq("workspace_id", workspaceId).maybeSingle();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "localhost"}`;
  return { origin, status: data ? { createdAt: data.created_at, lastUsedAt: data.last_used_at } : null };
}

async function mcpStatus() {
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("mcp_tokens").select("created_at, last_used_at, last_client").eq("workspace_id", workspaceId).maybeSingle();
  return data ? { createdAt: data.created_at, lastUsedAt: data.last_used_at, lastClient: data.last_client } : null;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Bloque de Ajustes: título pequeño en mayúsculas y sus secciones. */
function Group({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div id={id} className="flex scroll-mt-20 flex-col gap-4">
      <h2 className="mt-6 font-display text-2xl">{title}</h2>
      {children}
    </div>
  );
}

export default async function AjustesPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  // Lo que solo tiene el dueño (Noticias, vídeos, Claude, widgets de iPhone, asistente y PROFITY) no sale en otras cuentas.
  const f = await getFeatures();
  // «Conectar tu IA» (Claude, ChatGPT u otras): para las cuentas que no son del dueño; con plan Max, si no, el muro de pago.
  const showIa = !f.claude;
  const iaAllowed = showIa && (await getEntitlements()).can("aiConnector");
  const advanced = f.claude || f.iphoneWidgets || f.ownerTools || showIa;
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .maybeSingle();

  const { data: devices } = await supabase.from("push_subscriptions").select("id, endpoint, user_agent, created_at, last_success_at").order("created_at");
  const p = profile;
  const ctx = await getContext();
  const none = { data: null };
  const { data: integ } = f.favorites ? await supabase.from("integrations").select("account_email, last_sync_at, last_sync_error, last_sync_added, sync_likes, sync_playlists").eq("provider", "google").maybeSingle() : none;
  if (f.news) await ensureNewsSetup(supabase, ctx.workspaceId, ctx.userId);
  const [{ data: newsTopics }, { data: newsSources }] = f.news ? await Promise.all([
    supabase.from("news_topics").select("id, name, description, keywords, color, active").eq("workspace_id", ctx.workspaceId).order("sort_order"),
    supabase.from("news_sources").select("id, kind, name, handle, topic_id, active, status, last_error, last_checked_at, preset").eq("workspace_id", ctx.workspaceId).order("created_at"),
  ]) : [none, none];
  const { data: feeds } = f.favorites ? await supabase.from("youtube_feeds").select("id, title, last_checked_at, last_error, last_added").eq("workspace_id", ctx.workspaceId).order("created_at") : none;
  const budgetCents = p?.ai_monthly_budget_cents ?? 1000;
  const budget = await getBudget({ supabase: ctx.supabase, workspaceId: ctx.workspaceId, timezone: ctx.timezone, budgetCents });
  const { data: bizRows } = await supabase.from("businesses").select("id, name").eq("workspace_id", ctx.workspaceId).eq("archived", false).order("name");
  const businesses = bizRows ?? [];
  const brand = await getMyBrand();
  const { data: socialAccs } = await supabase.from("social_accounts").select("id, platform, username, business_id").eq("workspace_id", ctx.workspaceId);
  const unassigned = [
    ...(socialAccs ?? []).filter((a) => !a.business_id).map((a) => ({ id: a.id, kind: (a.platform === "tiktok" ? "tiktok" : "instagram") as "tiktok" | "instagram", label: a.username ? `@${a.username}` : "Cuenta" })),
  ];
  const models = getModelNames();
  const { data: saved } = await supabase.from("ai_prices").select("model, input_eur_per_mtok, output_eur_per_mtok");
  const price = (model: string, d: { input: number; output: number }) => { const r = saved?.find((x) => x.model === model); return { model, input: r ? Number(r.input_eur_per_mtok) : d.input, output: r ? Number(r.output_eur_per_mtok) : d.output }; };
  const prices = [price(models.fast, DEFAULT_PRICES.fast), ...(models.video !== models.fast ? [price(models.video, DEFAULT_PRICES.video)] : [])];
  // Cabecera (091/092/093): perfil en una fila, los bloques con su resumen y tus negocios. Cada dato sale una sola vez.
  const [uiPrefs, mcp, widget, bizFull] = await Promise.all([
    getUiPrefs(),
    f.claude || iaAllowed ? mcpStatus() : Promise.resolve(null),
    f.iphoneWidgets ? widgetStatus() : Promise.resolve(null),
    supabase.from("businesses").select("id, name, color, kind, is_general").eq("workspace_id", ctx.workspaceId).eq("archived", false).order("sort_order").order("created_at"),
  ]);
  const kindLabel = new Map<string, string>(KINDS.map((k) => [k.id, k.label]));
  const bizList = (bizFull.data ?? []).map((b) => ({
    id: b.id, name: b.name, color: b.color, general: b.is_general,
    line: b.is_general ? "Reparto entre negocios" : (kindLabel.get(b.kind ?? "") ?? ""),
  })).sort((a, b) => Number(a.general) - Number(b.general));
  const name = p?.display_name?.trim() || (auth.user?.email ?? "Tú").split("@")[0];
  const eur = (micros: number) => (micros / 1_000_000).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
  const hh = (t?: string | null) => (t ?? "").slice(0, 5);
  const quiet = p && hh(p.quiet_hours_start) !== hh(p.quiet_hours_end) ? `Silencio de ${hh(p.quiet_hours_start)} a ${hh(p.quiet_hours_end)}` : "Sin horas de silencio";
  const nDevices = (devices ?? []).length;
  const blocks = [
    { id: "cuenta" as const, label: "Cuenta", summary: "Tu plan, zona horaria, tus datos, instalar la app" },
    { id: "avisos" as const, label: "Avisos", summary: `${quiet} · ${nDevices === 1 ? "1 dispositivo" : `${nDevices} dispositivos`}` },
    { id: "apariencia" as const, label: "Apariencia y menú", summary: `Claro u oscuro · ${uiPrefs.tabs.length} ${uiPrefs.tabs.length === 1 ? "pestaña" : "pestañas"}` },
    { id: "funciones" as const, label: "Funciones", summary: [`IA ${eur(budget.spentMicros)} de ${(budgetCents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" })}`, f.news && "noticias", "redes", unassigned.length > 0 && `${unassigned.length} ${unassigned.length === 1 ? "cuenta" : "cuentas"} sin negocio`, f.favorites && "YouTube"].filter(Boolean).join(" · ") },
    ...(advanced ? [{ id: "avanzado" as const, label: "Avanzado", summary: [f.claude && (mcp ? "Claude conectado" : "Claude sin conectar"), showIa && (mcp ? "IA conectada" : "Conectar tu IA (Claude, ChatGPT…)"), f.iphoneWidgets && (widget?.status ? "widgets activos" : "widgets sin configurar"), f.ownerTools && "asistente, PROFITY"].filter(Boolean).join(" · ") }] : []),
  ];
  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="flex max-w-xl flex-col gap-4">
        <ProfileCard name={name} subtitle={auth.user?.email ?? (f.owner ? "Dueño" : "Tu cuenta")} />
        <BlockIndex blocks={blocks} />
        <BusinessList businesses={bizList} />
        <Group id="cuenta" title="Cuenta">
          <div id="plan" className="scroll-mt-20"><Section title="Tu plan"><PlanCard /></Section></div>
          <Section title="Tu cuenta">
            {/* El correo está en el perfil de arriba y el presupuesto de IA, editable, en Funciones. */}
            <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
              <dt className="text-muted">Zona horaria</dt>
              <dd>{profile?.timezone ?? "Europe/Madrid"}</dd>
            </dl>
          </Section>
          {p && (
            <Section title="Sobre ti (opcional)">
              <AboutYouForm initial={{
                age_range: (AGE_RANGE_IDS as string[]).includes(p.age_range ?? "") ? (p.age_range as AgeRange) : null,
                heard_from: (HEARD_FROM_IDS as string[]).includes(p.heard_from ?? "") ? (p.heard_from as HeardFrom) : null,
                heard_from_other: p.heard_from_other ?? "",
              }} />
            </Section>
          )}
          <Section title="Tus datos"><DataSettings email={auth.user?.email ?? ""} videos={f.favorites} /></Section>
          <Section title="Instalar la app"><InstallGuide /></Section>
        </Group>

        <Group id="avisos" title="Avisos">
          <Section title="Avisos en este dispositivo"><PushSetup vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} devices={devices ?? []} /></Section>
          {p && (
            <Section title="Qué avisos quieres">
              <NotificationSettingsForm showStreak={f.ruta} initial={{
                task_reminders_enabled: p.task_reminders_enabled, event_lead_minutes: p.event_lead_minutes, quiet_hours_start: p.quiet_hours_start, quiet_hours_end: p.quiet_hours_end,
                daily_digest_enabled: p.daily_digest_enabled, daily_digest_time: p.daily_digest_time, overdue_alert_enabled: p.overdue_alert_enabled, overdue_alert_time: p.overdue_alert_time,
                weekly_review_enabled: p.weekly_review_enabled, weekly_review_dow: p.weekly_review_dow, weekly_review_time: p.weekly_review_time,
                streak_alert_enabled: p.streak_alert_enabled, streak_alert_time: p.streak_alert_time,
                quiet_days: p.quiet_days ?? null,
              }} />
            </Section>
          )}
          {p && (
            <div id="revisiones" className="scroll-mt-20"><Section title="Revisiones (diaria, semanal y mensual)">
              <ReviewSettings initial={{
                review_daily_enabled: p.review_daily_enabled, review_daily_time: p.review_daily_time.slice(0, 5),
                review_weekly_enabled: p.review_weekly_enabled, review_weekly_dow: p.review_weekly_dow, review_weekly_time: p.review_weekly_time.slice(0, 5),
                review_monthly_enabled: p.review_monthly_enabled, review_monthly_time: p.review_monthly_time.slice(0, 5),
              }} />
            </Section></div>
          )}
        </Group>

        <Group id="apariencia" title="Apariencia y menú">
          <Section title="Tema"><ThemeToggle /></Section>
          <Section title="Navegación"><NavSettings tabs={uiPrefs.tabs} showCapture={uiPrefs.showCapture} sections={sectionsFor(f)} defaultTabs={defaultTabsFor(f)} /></Section>
          {!f.owner && <Section title="Tutorial"><RestartTourButton /></Section>}
        </Group>

        <Group id="funciones" title="Funciones">
          <Section title="Inteligencia artificial">
            <BudgetBanner />
            <AiSettingsForm hasKey={hasGeminiKey()} budgetEur={budgetCents / 100} autoApply={p?.ai_auto_apply ?? false} spentMicros={budget.spentMicros} pct={budget.pct} byFeature={budget.byFeature} prices={prices} />
          </Section>
          {f.news && <Section title="Noticias">
            <NewsSettings settings={{ enabled: p?.news_enabled ?? true, time: (p?.news_time ?? "08:00").slice(0, 5), weekends: p?.news_weekends ?? true }} topics={newsTopics ?? []} sources={(newsSources ?? []) as SourceView[]} />
          </Section>}
          <div id="redes" className="scroll-mt-20"><Section title="Redes">
            <SocialSettings initial={{ social_alerts_enabled: p?.social_alerts_enabled ?? false }} />
          </Section></div>
          <div id="marca" className="scroll-mt-20"><Section title="Marcas y colaboraciones">
            <BrandEntry status={(brand?.status ?? null) as BrandStatus | null} name={brand?.name ?? null} owner={f.ownerTools} />
          </Section></div>
          {unassigned.length > 0 && <div id="sin-negocio" className="scroll-mt-20"><Section title="Cuentas sin negocio"><UnassignedAccounts accounts={unassigned} businesses={businesses} /></Section></div>}
          {f.favorites && <Section title="YouTube y vídeos">
            <YoutubeSettings configured={!!googleConfig() && !!process.env.TOKEN_ENCRYPTION_KEY} longMinutes={p?.video_long_minutes ?? 20} flash={sp.google}
              status={integ ? { email: integ.account_email, lastSyncAt: integ.last_sync_at, lastError: integ.last_sync_error, lastAdded: integ.last_sync_added, likes: integ.sync_likes, playlists: Array.isArray(integ.sync_playlists) ? (integ.sync_playlists as { id: string; title: string }[]) : [] } : null} />
            <div className="mt-4 border-t border-border pt-4">
              <h4 className="mb-3 text-sm font-medium">Listas de YouTube sin Google Cloud</h4>
              <PlaylistFeeds feeds={(feeds ?? []).map((x) => ({ id: x.id, title: x.title, lastCheckedAt: x.last_checked_at, lastError: x.last_error, lastAdded: x.last_added }))} />
            </div>
          </Section>}
        </Group>

        {advanced && <Group id="avanzado" title="Avanzado">
          {f.claude && <div id="claude" className="scroll-mt-20"><Section title="Conectar Claude"><ClaudeConnector status={mcp} /></Section></div>}
          {showIa && <div id="ia" className="scroll-mt-20"><Section title="Conectar tu IA">{iaAllowed ? <AiConnector status={mcp} /> : <Paywall feature="aiConnector" />}</Section></div>}
          {f.iphoneWidgets && <div id="widgets" className="scroll-mt-20"><Section title="Widgets de iPhone">{widget && <WidgetSetup {...widget} />}</Section></div>}
          {f.ownerTools && <Section title="Asistente de configuración"><KeyGenerator /></Section>}
          {f.ownerTools && <Section title="Importar desde PROFITY"><ProfityImport /></Section>}
          {f.ownerTools && <Section title="Afiliados y anuncios">
            <div className="flex flex-wrap gap-2">
              <Link href="/afiliados#gestion" className="press inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-[15px] font-semibold">Gestionar afiliados</Link>
              <Link href="/anuncios" className="press inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-[15px] font-semibold">Anuncios propios</Link>
            </div>
          </Section>}
        </Group>}

        <form action={signOut} className="mt-4">
          <Button type="submit" variant="secondary" className="min-h-12 w-full text-bad"><LogOut className="size-4" aria-hidden /> Cerrar sesión</Button>
        </form>
      </div>
    </>
  );
}
