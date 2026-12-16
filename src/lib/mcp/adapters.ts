import "server-only";
import { formatDate, zonedToUtc } from "@/lib/dates";
import { formatEUR } from "@/lib/money";
import {
  DEAL_LABELS, DEAL_NETWORKS, DELIVERABLE_LABELS, deliverableMediaKind, deliverableTitle, remainingOf,
  type DealNetwork, type DealPaymentMethod, type DealStatus, type DeliverableKind,
} from "@/lib/collabs/status";
import { FORMAT_LABELS, IDEA_LABELS, type IdeaFormat, type IdeaNetwork, type IdeaStatus } from "@/lib/ideas/status";
import { ToolError } from "./protocol";
import { link, today, type McpCtx } from "./tools";

/**
 * Ideas de contenido (`content_ideas`) y colaboraciones con marcas (`brand_deals` + entregables + cobros) para el conector,
 * con las MISMAS tablas y reglas que la pantalla de Redes (`redes/{idea,collab}-actions.ts`). Siempre filtrado por el espacio
 * de la clave. Nada se borra. Los cobros los convierten en ingresos los triggers de la base de datos (nunca a mano).
 */
const NETWORK_ALIASES: Record<string, DealNetwork> = { instagram: "instagram", ig: "instagram", insta: "instagram", tiktok: "tiktok", tt: "tiktok", youtube: "youtube", yt: "youtube", otra: "otra", otro: "otra" };
export function netArg(raw: string | undefined): IdeaNetwork | null {
  if (!raw) return null;
  const k = NETWORK_ALIASES[raw.trim().toLowerCase().replace(/[^a-z]/g, "")];
  if (!k) throw new ToolError(`No entiendo la red «${raw}». Usa ${DEAL_NETWORKS.join(", ")}.`);
  return k;
}

// ------------------------------------------------------------------ ideas
export async function saveIdea(c: McpCtx, e: { title: string; notes?: string | null; hook?: string | null; body?: string | null; cta?: string | null; network?: IdeaNetwork | null; format?: IdeaFormat | null; tags?: string[]; businessId: string | null }) {
  const scripted = !!(e.hook?.trim() || e.body?.trim() || e.cta?.trim());
  const { data, error } = await c.db.from("content_ideas").insert({
    workspace_id: c.workspaceId, user_id: c.userId, title: e.title.slice(0, 140), notes: e.notes?.slice(0, 4000) || null,
    hook: e.hook?.slice(0, 300) || null, body: e.body?.slice(0, 3000) || null, cta: e.cta?.slice(0, 300) || null,
    network: e.network ?? null, format: e.format ?? null, tags: (e.tags ?? []).slice(0, 10), business_id: e.businessId,
    status: scripted ? "guion" : "idea",
  }).select("id, status").single();
  if (error) throw new Error(error.message);
  return { id: data.id, status: data.status as IdeaStatus, href: link(c, "/redes?vista=ideas") };
}

export async function listIdeas(c: McpCtx, o: { limit?: number; status?: IdeaStatus } = {}): Promise<string> {
  let q = c.db.from("content_ideas").select("id, title, status, network, format, hook, body, cta, notes, updated_at, post_id").eq("workspace_id", c.workspaceId);
  if (o.status) q = q.eq("status", o.status);
  const { data } = await q.order("updated_at", { ascending: false }).limit(o.limit ?? 30);
  if (!data?.length) return o.status ? `No hay ideas en «${IDEA_LABELS[o.status]}».` : "Aún no hay ideas apuntadas.";
  return data.map((i) => {
    const meta = [IDEA_LABELS[i.status as IdeaStatus] ?? i.status, i.format ? FORMAT_LABELS[i.format as IdeaFormat] : null, i.network, i.post_id ? "ya es borrador" : null].filter(Boolean).join(" · ");
    const script = [i.hook && `Gancho: ${i.hook}`, i.body, i.cta && `Cierre: ${i.cta}`].filter(Boolean).join(" / ") || i.notes || "";
    return `- ${i.title} (${meta}; ${formatDate(i.updated_at.slice(0, 10))}) · id: ${i.id}${script ? `\n  ${script.slice(0, 240).replace(/\n/g, " ")}` : ""}`;
  }).join("\n") + `\nVerlas: ${link(c, "/redes?vista=ideas")}`;
}

// ------------------------------------------------------------------ colaboraciones
export type DealDraft = {
  brand: string; amountCents: number; expectedPayDate: string | null; status: DealStatus; networks: DealNetwork[]; businessId: string | null; notes: string | null;
  contactName?: string | null; contactEmail?: string | null; contactInstagram?: string | null; contactPhone?: string | null;
  deliverables: { kind: DeliverableKind; dueOn: string | null }[];
};

/** Crea la colaboración y cada entregable con su borrador en Contenido (a las 12:00 de su día), como `addDeliverable`. */
export async function saveDeal(c: McpCtx, d: DealDraft) {
  const { data: deal, error } = await c.db.from("brand_deals").insert({
    workspace_id: c.workspaceId, user_id: c.userId, brand: d.brand.slice(0, 80), amount_cents: d.amountCents, expected_pay_date: d.expectedPayDate,
    status: d.status, networks: d.networks, business_id: d.businessId, notes: d.notes?.slice(0, 2000) || null,
    contact_name: d.contactName || null, contact_email: d.contactEmail || null, contact_instagram: d.contactInstagram?.replace(/^@/, "") || null, contact_phone: d.contactPhone || null,
  }).select("id").single();
  if (error) throw new Error(error.message);
  const made: string[] = [];
  for (const it of d.deliverables.slice(0, 30)) {
    const { data: post } = await c.db.from("social_posts").insert({
      workspace_id: c.workspaceId, user_id: c.userId, title: deliverableTitle(d.brand, it.kind), media_kind: deliverableMediaKind(it.kind),
      business_id: d.businessId, notes: `Colaboración con ${d.brand}.`,
      ...(it.dueOn ? { scheduled_at: zonedToUtc(it.dueOn, "12:00", c.timezone).toISOString() } : {}),
    }).select("id").single();
    const { error: e2 } = await c.db.from("brand_deal_deliverables").insert({ workspace_id: c.workspaceId, user_id: c.userId, deal_id: deal.id, kind: it.kind, due_on: it.dueOn, post_id: post?.id ?? null });
    if (!e2) made.push(`${DELIVERABLE_LABELS[it.kind]}${it.dueOn ? ` (${formatDate(it.dueOn)})` : ""}`);
  }
  return { id: deal.id, deliverables: made, href: link(c, "/redes?vista=colaboraciones") };
}

type DealRow = { id: string; brand: string; status: string; amount_cents: number; paid_cents: number; expected_pay_date: string | null; business_id: string | null };
const DEAL_COLS = "id, brand, status, amount_cents, paid_cents, expected_pay_date, business_id" as const;
const num = (r: DealRow): DealRow => ({ ...r, amount_cents: Number(r.amount_cents), paid_cents: Number(r.paid_cents) });

export async function listDeals(c: McpCtx, o: { limit?: number; status?: DealStatus; pendingOnly?: boolean } = {}): Promise<string> {
  let q = c.db.from("brand_deals").select(DEAL_COLS).eq("workspace_id", c.workspaceId);
  if (o.status) q = q.eq("status", o.status);
  if (o.pendingOnly) q = q.in("status", ["aceptada", "entregada", "facturada"]);
  const { data } = await q.order("updated_at", { ascending: false }).limit(o.limit ?? 30);
  if (!data?.length) return o.status ? `No hay colaboraciones en «${DEAL_LABELS[o.status]}».` : "Aún no hay colaboraciones apuntadas.";
  const deals = (data as DealRow[]).map(num);
  const { data: dl } = await c.db.from("brand_deal_deliverables").select("deal_id, kind, due_on, status").eq("workspace_id", c.workspaceId).in("deal_id", deals.map((d) => d.id));
  const t = today(c);
  return deals.map((d) => {
    const items = (dl ?? []).filter((x) => x.deal_id === d.id);
    const left = remainingOf(d);
    const money = d.amount_cents ? `${formatEUR(d.amount_cents)}${d.paid_cents ? ` (cobrado ${formatEUR(d.paid_cents)})` : ""}` : "sin importe";
    const due = d.expected_pay_date && d.status !== "cobrada" && left > 0 ? ` · cobro ${formatDate(d.expected_pay_date)}${d.expected_pay_date < t ? " (VENCIDO)" : ""}` : "";
    const ent = items.length ? `\n  Entregables: ${items.map((x) => `${DELIVERABLE_LABELS[x.kind as DeliverableKind] ?? x.kind}${x.due_on ? ` ${formatDate(x.due_on)}` : ""}${x.status === "hecho" ? " ✓" : ""}`).join(", ")}` : "";
    return `- ${d.brand} · ${DEAL_LABELS[d.status as DealStatus] ?? d.status} · ${money}${due} · id: ${d.id}${ent}`;
  }).join("\n") + `\nVerlas: ${link(c, "/redes?vista=colaboraciones")}`;
}

/** Busca una colaboración por id o por marca (sin cobrar del todo primero). Ambigua = pregunta. */
export async function findDeal(c: McpCtx, o: { id?: string; brand?: string }): Promise<DealRow> {
  if (o.id) {
    const { data } = await c.db.from("brand_deals").select(DEAL_COLS).eq("workspace_id", c.workspaceId).eq("id", o.id).maybeSingle();
    if (!data) throw new ToolError("No hay ninguna colaboración con ese id (ver_colaboraciones).");
    return num(data as DealRow);
  }
  if (!o.brand) throw new ToolError("Di la marca o el id de la colaboración.");
  const { data } = await c.db.from("brand_deals").select(DEAL_COLS).eq("workspace_id", c.workspaceId).ilike("brand", `%${o.brand.replace(/[%_]/g, "")}%`).neq("status", "perdida").order("updated_at", { ascending: false }).limit(10);
  const rows = ((data ?? []) as DealRow[]).map(num);
  const open = rows.filter((r) => remainingOf(r) > 0 && r.status !== "cobrada");
  const pick = open.length ? open : rows;
  if (!pick.length) throw new ToolError(`No hay ninguna colaboración con «${o.brand}».`);
  if (pick.length > 1) throw new ToolError(`Hay ${pick.length} colaboraciones con «${o.brand}»: ${pick.map((r) => `${r.brand} (${DEAL_LABELS[r.status as DealStatus]}, ${formatEUR(r.amount_cents)}, id ${r.id})`).join("; ")}. Pregunta cuál y pasa el id.`);
  return pick[0];
}

/** Apunta un cobro (por lo que falte, o el importe dicho). La BD suma lo cobrado, pasa a «cobrada» y crea el ingreso. */
export async function payDeal(c: McpCtx, deal: DealRow, o: { amountCents?: number | null; paidOn: string; method: DealPaymentMethod }) {
  const left = remainingOf(deal);
  const amount = o.amountCents ?? left;
  if (!amount || amount <= 0) {
    if (!deal.amount_cents) throw new ToolError(`La colaboración con ${deal.brand} no tiene importe: di cuánto te han pagado.`);
    throw new ToolError(`La colaboración con ${deal.brand} ya está cobrada (${formatEUR(deal.paid_cents)}).`);
  }
  const { error } = await c.db.from("brand_deal_payments").insert({ workspace_id: c.workspaceId, user_id: c.userId, deal_id: deal.id, paid_on: o.paidOn, amount_cents: amount, method: o.method, note: "Apuntado desde la IA" });
  if (error) throw new Error(error.message);
  const { data: after } = await c.db.from("brand_deals").select("status, paid_cents").eq("id", deal.id).eq("workspace_id", c.workspaceId).maybeSingle();
  return { amount, status: (after?.status ?? deal.status) as DealStatus, paid: Number(after?.paid_cents ?? deal.paid_cents + amount), counted: !!deal.business_id };
}
