import "server-only";
import { getBilling } from "@/lib/billing/entitlements-server";
import { getContext } from "@/lib/context";
import { todayISO } from "@/lib/dates";
import { createAdminClient } from "@/lib/supabase/admin";
import { acceptsReference, modelUsable, needsReference, type Aspect } from "./catalog";
import { creditsPerUnit, creditsToCents, generationQuote, packQuotes, type StudioSettings } from "./pricing";
import { studioConfigured } from "./provider";
import { grantMonthlyGift, loadModels, loadSettings, signedResult } from "./service";
import type { StudioGeneration, StudioMove, StudioPageData } from "./view-types";

export type StudioPage = StudioPageData & { settings: StudioSettings };

/** Lo que enseña /estudio (servidor). Con la clave de servicio, pero filtrando SIEMPRE por la persona de la sesión. */
export async function loadStudioPage(): Promise<StudioPage> {
  const { userId, workspaceId, timezone } = await getContext();
  const admin = createAdminClient();
  const [settings, models, billing] = await Promise.all([loadSettings(admin), loadModels(admin), getBilling()]);
  if (billing.phase === "live") await grantMonthlyGift(admin, userId, billing, todayISO(new Date(), timezone));
  const [{ data: wallet }, { data: gens }, { data: moves }] = await Promise.all([
    admin.from("studio_wallets").select("balance").eq("user_id", userId).maybeSingle(),
    admin.from("studio_generations").select("id, model_id, kind, prompt, aspect, duration_s, credits, status, error, result_path, result_mime, expires_at, created_at, post_id, refunded_at, studio_models(label)")
      .eq("user_id", userId).eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(30),
    admin.from("studio_ledger").select("id, kind, credits, balance_after, amount_cents, note, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
  ]);
  const generations: StudioGeneration[] = await Promise.all((gens ?? []).map(async (g) => {
    const date = g.created_at.slice(0, 10);
    const ext = g.result_mime === "video/mp4" ? "mp4" : g.result_mime === "image/png" ? "png" : g.result_mime === "image/webp" ? "webp" : "jpg";
    // Una firma por archivo; la descarga es la misma URL con `download=` (el nombre lleva «generado-con-ia»).
    const view = g.result_path ? await signedResult(admin, g.result_path) : null;
    const download = view ? `${view}${view.includes("?") ? "&" : "?"}download=${encodeURIComponent(`biburu-generado-con-ia-${date}-${g.id.slice(0, 6)}.${ext}`)}` : null;
    return {
      id: g.id, model: (g.studio_models as unknown as { label: string } | null)?.label ?? g.model_id, kind: g.kind === "video" ? "video" : "image",
      prompt: g.prompt, aspect: g.aspect as Aspect, duration: g.duration_s, credits: g.credits, status: g.status as StudioGeneration["status"],
      error: g.error, refunded: !!g.refunded_at, viewUrl: view, downloadUrl: download, expiresAt: g.expires_at, createdAt: g.created_at, postId: g.post_id,
    };
  }));
  return {
    configured: studioConfigured(),
    balance: wallet?.balance ?? 0,
    settings,
    models: models.filter(modelUsable).map((m) => {
      const per = creditsPerUnit(m, settings);
      return {
        id: m.id, kind: m.kind, label: m.label, description: m.description, unit: m.unit, creditsPerUnit: per, centsPerUnit: creditsToCents(per, settings),
        durations: m.durations, aspects: m.aspects, acceptsRef: acceptsReference(m), needsRef: needsReference(m),
        // Créditos por formato (los que cobran por megapíxel cuestan distinto en 1:1).
        aspectCredits: Object.fromEntries(m.aspects.map((a) => [a, generationQuote(m, a, m.durations[0] ?? null, settings).credits / (m.unit === "second" ? (m.durations[0] ?? 1) : 1)])) as Partial<Record<Aspect, number>>,
      };
    }),
    packs: packQuotes(settings).map((q) => ({ priceCents: q.priceCents, credits: q.credits })),
    generations,
    moves: (moves ?? []).map((m) => ({ id: m.id, kind: m.kind as StudioMove["kind"], credits: m.credits, balanceAfter: m.balance_after, amountCents: m.amount_cents, note: m.note, createdAt: m.created_at })),
  };
}
