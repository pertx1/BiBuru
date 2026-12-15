import Link from "next/link";
import { Camera, Eye, Heart, Music2, Play } from "lucide-react";
import { Odometer } from "@/components/ui/odometer";
import { getContext } from "@/lib/context";
import { addDays } from "@/lib/dates";
import { bestOfWeek } from "@/lib/social/stats";
import { WidgetCard } from "../widget-card";
import { businessOf, type WidgetProps } from "../types";

const n = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("es-ES"));
/** Seguidores como en la maqueta de la creadora (pantallas-a/004): 12.480 · 38,2 mil. */
const grouped = new Intl.NumberFormat("es-ES", { useGrouping: "always" });
const followers = (v: number | null) => (v == null ? "—" : v >= 20_000 ? `${(Math.round(v / 100) / 10).toLocaleString("es-ES")} mil` : grouped.format(v));
const NetIcon = ({ platform }: { platform: string }) => (platform === "tiktok" ? <Music2 className="size-4" aria-hidden /> : <Camera className="size-4" aria-hidden />);
const empty = <p className="text-sm text-muted">Conecta Instagram o TikTok en Redes.</p>;

/** «Seguidores»: total y variación de 7 días de cada cuenta conectada (de la foto diaria). */
export async function SocialFollowersWidget({ w, ctx }: WidgetProps) {
  const { supabase, workspaceId } = await getContext();
  const biz = businessOf(w, ctx);
  let accQ = supabase.from("social_accounts").select("id, platform, username").eq("workspace_id", workspaceId);
  if (biz) accQ = accQ.eq("business_id", biz.id);
  const { data: accs } = await accQ;
  const title = biz ? `Seguidores · ${biz.name}` : "Seguidores";
  const href = biz ? `/negocios/${biz.id}/redes` : "/redes";
  if (!accs?.length) return <WidgetCard title={title} href={href}>{empty}</WidgetCard>;
  const { data: rows } = await supabase.from("social_daily").select("account_id, day, followers").eq("workspace_id", workspaceId).gte("day", addDays(ctx.today, -9)).not("followers", "is", null).order("day");
  // Una ficha por cuenta (pantallas-a/004): red, cifra grande y lo ganado en 7 días.
  return (
    <WidgetCard title={title} href={href}>
      <ul className={`grid gap-2 ${w.size !== "s" && accs.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
        {accs.map((a) => {
          const r = (rows ?? []).filter((x) => x.account_id === a.id);
          const last = r.at(-1)?.followers ?? null, first = r.find((x) => x.day >= addDays(ctx.today, -8))?.followers ?? null;
          const d = last != null && first != null ? last - first : null;
          return (
            <li key={a.id} className="min-w-0 rounded-2xl bg-fill px-3 py-2.5">
              <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium"><NetIcon platform={a.platform} /><span className="truncate">{a.platform === "tiktok" ? "TikTok" : "Instagram"}</span></p>
              <p className="truncate text-xs text-muted">@{a.username}</p>
              <p className="mt-1 text-[1.6rem] font-semibold leading-tight tabular-nums tracking-[-0.035em]"><Odometer value={followers(last)} /></p>
              {d != null && <p className={`text-xs font-medium tabular-nums ${d >= 0 ? "text-good" : "text-bad"}`}>{d >= 0 ? "+" : ""}{grouped.format(d)} esta semana</p>}
            </li>
          );
        })}
      </ul>
    </WidgetCard>
  );
}

/** «Mejor publicación de la semana» (por interacciones). */
export async function SocialBestPostWidget() {
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("social_media").select("id, caption, permalink, thumbnail_url, posted_at, reach, views, interactions, likes, comments")
    .eq("workspace_id", workspaceId).gte("posted_at", new Date(Date.parse(new Date().toISOString()) - 7 * 86400_000).toISOString()).limit(200);
  const best = bestOfWeek(data ?? []);
  return (
    <WidgetCard title="Mejor publicación de la semana" href="/redes">
      {!best ? <p className="text-sm text-muted">Sin publicaciones en los últimos 7 días.</p> : (
        <a href={best.permalink ?? "/redes"} target="_blank" rel="noopener noreferrer" className="flex gap-3">
          {/* Miniatura alta con el botón de reproducir encima (pantallas-a/004). */}
          <span className="relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- miniatura externa */}
            {best.thumbnail_url && <img src={best.thumbnail_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />}
            <span className="absolute inset-0 flex items-center justify-center bg-black/15 text-white" aria-hidden><Play className="size-6 fill-current" /></span>
          </span>
          <span className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="line-clamp-3 font-semibold leading-snug">{best.caption || "(sin texto)"}</span>
            <span className="flex flex-wrap gap-x-3 text-xs text-muted tabular-nums">
              <span className="inline-flex items-center gap-1"><Heart className="size-3.5" aria-hidden />{n(best.interactions ?? (best.likes ?? 0) + (best.comments ?? 0))} interacciones</span>
              <span className="inline-flex items-center gap-1"><Eye className="size-3.5" aria-hidden />alcance {n(best.reach)}</span>
            </span>
          </span>
        </a>
      )}
    </WidgetCard>
  );
}

/** «Próximas publicaciones» programadas (Instagram y TikTok). */
export async function SocialUpcomingWidget({ w }: WidgetProps) {
  const { supabase, workspaceId } = await getContext();
  const { data } = await supabase.from("social_posts").select("id, title, caption, scheduled_at, status").eq("workspace_id", workspaceId).in("status", ["programada", "publicando", "error"])
    .order("scheduled_at").limit(w.size === "l" ? 6 : 3);
  return (
    <WidgetCard title="Próximas publicaciones" href="/redes?vista=contenido">
      {!data?.length ? <p className="text-sm text-muted">Nada programado.</p> : (
        <ul className="flex flex-col divide-y divide-border">
          {data.map((p) => (
            <li key={p.id}><Link href={`/redes?vista=contenido&abrir=${p.id}`} className="flex min-h-14 items-center gap-3 py-1.5 text-sm">
              {/* Día en negrita y hora debajo (pantallas-a/004 «Programado»). */}
              <span className="w-14 shrink-0 leading-tight">
                <span className="block font-semibold first-letter:uppercase">{p.scheduled_at ? new Date(p.scheduled_at).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric" }).replace(",", "") : ""}</span>
                <span className="num block text-xs text-muted">{p.scheduled_at ? new Date(p.scheduled_at).toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }) : ""}</span>
              </span>
              <span className="line-clamp-2 min-w-0 flex-1">{p.title || p.caption || "(sin texto)"}</span>
              {p.status === "error" ? <span className="shrink-0 rounded-full bg-bad/10 px-2 py-0.5 text-xs font-semibold text-bad">Error</span>
                : p.status === "publicando" ? <span className="shrink-0 rounded-full bg-fill px-2 py-0.5 text-xs font-semibold">Publicando</span>
                : <span className="shrink-0 rounded-full bg-[color-mix(in_oklab,var(--good)_14%,transparent)] px-2 py-0.5 text-xs font-semibold text-good">Listo</span>}
            </Link></li>
          ))}
        </ul>
      )}
    </WidgetCard>
  );
}
