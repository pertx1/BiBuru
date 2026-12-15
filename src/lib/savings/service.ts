import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { endOfMonth, startOfMonth } from "@/lib/dates";
import type { Database } from "@/lib/supabase/database.types";
import { euros, jarStats, moveError, savingsTotals, statusAfter, suggestedSaving, type Jar, type JarStatus } from "./calc";

/**
 * Ahorro personal: lecturas y cambios. Sirve con el cliente de sesión (RLS: solo lo tuyo) o con el de servicio (conector de
 * Claude); en ambos casos TODO filtra por espacio y persona. Nada de esto toca tablas ni cifras de los negocios.
 */
type Db = SupabaseClient<Database>;
export type SavingsCtx = { db: Db; workspaceId: string; userId: string; today: string };
export type JarView = Jar & ReturnType<typeof jarStats> & { notes: string | null; achieved_at: string | null };
export type HistoryItem = { id: string; type: "personal" | "jar"; kind: string; amount_cents: number; moved_on: string; note: string | null; label: string; created_at: string; jarId?: string };
export class SavingsError extends Error {}

export const MOVEMENT_LABEL: Record<string, string> = { income: "Ingreso personal", expense: "Gasto personal", owner_pay: "Me pago" };

export async function loadSavings(c: SavingsCtx) {
  const own = <T extends { eq: (k: string, v: string) => T }>(q: T) => q.eq("workspace_id", c.workspaceId).eq("user_id", c.userId);
  const [settings, movs, jars, moves, biz, stats] = await Promise.all([
    own(c.db.from("personal_finance").select("monthly_reminder")).maybeSingle(),
    own(c.db.from("personal_movements").select("id, kind, amount_cents, moved_on, note, business_id, created_at")).order("moved_on", { ascending: false }).order("created_at", { ascending: false }).limit(5000),
    own(c.db.from("savings_jars").select("id, name, emoji, target_cents, target_date, notes, status, achieved_at, sort_order")).order("sort_order").order("created_at"),
    own(c.db.from("savings_moves").select("id, jar_id, amount_cents, moved_on, note, created_at")).order("moved_on", { ascending: false }).order("created_at", { ascending: false }).limit(5000),
    c.db.from("businesses").select("id, name").eq("workspace_id", c.workspaceId),
    // Beneficio neto de todos los negocios desde el principio (las mismas cifras que Estadísticas). Solo se lee.
    c.db.rpc("stats_totals", { ws: c.workspaceId, p_from: "2000-01-01", p_to: c.today }),
  ]);
  for (const r of [settings, movs, jars, moves, stats]) if (r.error) throw new Error(r.error.message);
  const profit = (stats.data ?? []).reduce((t, r) => t + Number(r.income_cents) - Number(r.expense_cents), 0);
  const sum = (kind: string) => (movs.data ?? []).filter((m) => m.kind === kind).reduce((t, m) => t + Number(m.amount_cents), 0);
  const balanceOf = new Map<string, number>();
  for (const m of moves.data ?? []) balanceOf.set(m.jar_id, (balanceOf.get(m.jar_id) ?? 0) + Number(m.amount_cents));
  const saved = [...balanceOf.values()].reduce((t, x) => t + x, 0);
  const income = sum("income"), expense = sum("expense");
  const totals = { ...savingsTotals({ profit, income, expense, saved }), profit, income, expense };
  const jarViews: JarView[] = (jars.data ?? []).map((j) => ({ ...j, target_cents: j.target_cents == null ? null : Number(j.target_cents), status: j.status as JarStatus, ...jarStats({ target_cents: j.target_cents == null ? null : Number(j.target_cents), target_date: j.target_date, status: j.status as JarStatus }, balanceOf.get(j.id) ?? 0, c.today) }));
  const bizName = new Map((biz.data ?? []).map((b) => [b.id, b.name]));
  const jarName = new Map(jarViews.map((j) => [j.id, `${j.emoji ? `${j.emoji} ` : ""}${j.name}`]));
  const history: HistoryItem[] = [
    ...(movs.data ?? []).map((m) => ({ id: m.id, type: "personal" as const, kind: m.kind, amount_cents: Number(m.amount_cents), moved_on: m.moved_on, note: m.note, created_at: m.created_at,
      label: m.kind === "owner_pay" ? `Me pago${m.business_id && bizName.get(m.business_id) ? ` de ${bizName.get(m.business_id)}` : ""}` : MOVEMENT_LABEL[m.kind] })),
    ...(moves.data ?? []).map((m) => ({ id: m.id, type: "jar" as const, kind: Number(m.amount_cents) > 0 ? "apartar" : "sacar", amount_cents: Math.abs(Number(m.amount_cents)), moved_on: m.moved_on, note: m.note, created_at: m.created_at,
      label: `${Number(m.amount_cents) > 0 ? "Apartado a" : "Sacado de"} ${jarName.get(m.jar_id) ?? "hucha"}`, jarId: m.jar_id })),
  ].sort((a, b) => b.moved_on.localeCompare(a.moved_on) || b.created_at.localeCompare(a.created_at));
  return { totals, jars: jarViews, history, monthlyReminder: settings.data?.monthly_reminder ?? true };
}

export async function setOpening(c: SavingsCtx, cents: number, on: string, monthlyReminder?: boolean) {
  const { error } = await c.db.from("personal_finance").upsert({ workspace_id: c.workspaceId, user_id: c.userId, opening_cents: cents, opening_on: on, ...(monthlyReminder === undefined ? {} : { monthly_reminder: monthlyReminder }) }, { onConflict: "user_id,workspace_id" });
  if (error) throw new Error(error.message);
}

export async function setMonthlyReminder(c: SavingsCtx, on: boolean) {
  const { error } = await c.db.from("personal_finance").upsert({ workspace_id: c.workspaceId, user_id: c.userId, monthly_reminder: on }, { onConflict: "user_id,workspace_id" });
  if (error) throw new Error(error.message);
}

export async function addMovement(c: SavingsCtx, m: { kind: "income" | "expense" | "owner_pay"; cents: number; on: string; note?: string | null; businessId?: string | null }) {
  if (m.kind === "owner_pay" && m.businessId) {
    const { data } = await c.db.from("businesses").select("id").eq("id", m.businessId).eq("workspace_id", c.workspaceId).maybeSingle();
    if (!data) throw new SavingsError("Ese negocio no existe.");
  }
  const { data, error } = await c.db.from("personal_movements").insert({ workspace_id: c.workspaceId, user_id: c.userId, kind: m.kind, amount_cents: m.cents, moved_on: m.on, note: m.note || null, business_id: m.kind === "owner_pay" ? m.businessId ?? null : null }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}

export type JarInput = { name: string; emoji?: string | null; targetCents: number | null; targetDate?: string | null; notes?: string | null; status?: "active" | "paused" };

export async function createJar(c: SavingsCtx, j: JarInput) {
  const { data: last } = await c.db.from("savings_jars").select("sort_order").eq("workspace_id", c.workspaceId).eq("user_id", c.userId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await c.db.from("savings_jars").insert({ workspace_id: c.workspaceId, user_id: c.userId, name: j.name, emoji: j.emoji || null, target_cents: j.targetCents, target_date: j.targetDate || null, notes: j.notes || null, status: j.status ?? "active", sort_order: (last?.sort_order ?? 0) + 1 }).select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}

async function findJar(c: SavingsCtx, jarId: string) {
  const { data } = await c.db.from("savings_jars").select("id, name, emoji, target_cents, status").eq("id", jarId).eq("workspace_id", c.workspaceId).eq("user_id", c.userId).maybeSingle();
  if (!data) throw new SavingsError("No existe esa hucha.");
  return data;
}

export async function updateJar(c: SavingsCtx, jarId: string, j: JarInput) {
  await findJar(c, jarId);
  const { error } = await c.db.from("savings_jars").update({ name: j.name, emoji: j.emoji || null, target_cents: j.targetCents, target_date: j.targetDate || null, notes: j.notes || null }).eq("id", jarId).eq("user_id", c.userId);
  if (error) throw new Error(error.message);
}

/** Apartar (+) o sacar (−) dinero de una hucha. Comprueba lo disponible y el saldo; al llegar al objetivo, «conseguida». */
export async function moveJar(c: SavingsCtx, m: { jarId: string; kind: "apartar" | "sacar"; cents: number; on: string; note?: string | null }) {
  const jar = await findJar(c, m.jarId);
  const s = await loadSavings(c);
  const balance = s.jars.find((j) => j.id === jar.id)?.balance ?? 0;
  const err = moveError(m.kind, m.cents, { available: s.totals.available, balance, status: jar.status as JarStatus });
  if (err) throw new SavingsError(err);
  const signed = m.kind === "apartar" ? m.cents : -m.cents;
  const { error } = await c.db.from("savings_moves").insert({ workspace_id: c.workspaceId, user_id: c.userId, jar_id: jar.id, amount_cents: signed, moved_on: m.on, note: m.note || null });
  if (error) throw new Error(error.message);
  const after = balance + signed;
  const target = jar.target_cents == null ? null : Number(jar.target_cents);
  const status = statusAfter(jar.status as JarStatus, after, target);
  if (status !== jar.status) await c.db.from("savings_jars").update({ status, achieved_at: status === "achieved" ? new Date().toISOString() : null }).eq("id", jar.id).eq("user_id", c.userId);
  return { balance: after, status, name: `${jar.emoji ? `${jar.emoji} ` : ""}${jar.name}`, target };
}

export async function setJarStatus(c: SavingsCtx, jarId: string, status: "active" | "paused") {
  const jar = await findJar(c, jarId);
  if (jar.status === "archived") throw new SavingsError("Esta hucha está archivada.");
  const { error } = await c.db.from("savings_jars").update({ status }).eq("id", jarId).eq("user_id", c.userId);
  if (error) throw new Error(error.message);
}

/**
 * «Comprado»: lo de la hucha se gasta. Sale de la hucha (vuelve a Disponible) y se apunta como gasto personal por lo mismo,
 * así Disponible no cambia y la Caja baja lo que costó. La hucha se archiva.
 */
export async function buyJar(c: SavingsCtx, jarId: string, on: string) {
  const jar = await findJar(c, jarId);
  const s = await loadSavings(c);
  const balance = s.jars.find((j) => j.id === jar.id)?.balance ?? 0;
  const label = `${jar.emoji ? `${jar.emoji} ` : ""}${jar.name}`;
  if (balance > 0) {
    const { error: e1 } = await c.db.from("savings_moves").insert({ workspace_id: c.workspaceId, user_id: c.userId, jar_id: jar.id, amount_cents: -balance, moved_on: on, note: "Comprado" });
    if (e1) throw new Error(e1.message);
    const { error: e2 } = await c.db.from("personal_movements").insert({ workspace_id: c.workspaceId, user_id: c.userId, kind: "expense", amount_cents: balance, moved_on: on, note: `Comprado: ${label}` });
    if (e2) throw new Error(e2.message);
  }
  const { error } = await c.db.from("savings_jars").update({ status: "archived" }).eq("id", jar.id).eq("user_id", c.userId);
  if (error) throw new Error(error.message);
  return { spent: balance, label };
}

/** Borrar un movimiento (para corregir un error). */
export async function deleteHistoryItem(c: SavingsCtx, type: "personal" | "jar", id: string) {
  const table = type === "personal" ? "personal_movements" : "savings_moves";
  const { error } = await c.db.from(table).delete().eq("id", id).eq("workspace_id", c.workspaceId).eq("user_id", c.userId);
  if (error) throw new Error(error.message);
}

/** Beneficio del mes de todos los negocios (las mismas cifras que Estadísticas) y la sugerencia de apartar la mitad. */
export async function monthSuggestion(c: Pick<SavingsCtx, "db" | "workspaceId" | "today">) {
  const { data } = await c.db.rpc("stats_totals", { ws: c.workspaceId, p_from: startOfMonth(c.today), p_to: endOfMonth(c.today) });
  const profit = (data ?? []).reduce((t, r) => t + Number(r.income_cents) - Number(r.expense_cents), 0);
  // El mes en cascada por negocio (cierre de mes, pantallas-b/082): mismas cifras, solo se agrupan.
  const perBiz = new Map<string, number>();
  for (const r of data ?? []) perBiz.set(r.business_id, (perBiz.get(r.business_id) ?? 0) + Number(r.income_cents) - Number(r.expense_cents));
  const ids = [...perBiz.keys()];
  const { data: names } = ids.length ? await c.db.from("businesses").select("id, name, is_general").eq("workspace_id", c.workspaceId).in("id", ids) : { data: [] };
  const info = new Map((names ?? []).map((b) => [b.id, b]));
  const byBusiness = ids.map((id) => ({ id, name: info.get(id)?.name ?? "Negocio", general: info.get(id)?.is_general ?? false, profit: perBiz.get(id) ?? 0 }))
    .filter((b) => b.profit !== 0)
    .sort((a, b) => Number(a.general) - Number(b.general) || b.profit - a.profit);
  return { profit, suggested: suggestedSaving(profit), byBusiness, text: `${euros(suggestedSaving(profit))} (la mitad de ${euros(profit)} de beneficio)` };
}

/** Busca una hucha por nombre (sin tildes ni mayúsculas, vale una parte) entre las no archivadas. */
export function matchJar<T extends { name: string; status: string }>(jars: T[], name: string): T | null {
  const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
  const q = norm(name);
  const live = jars.filter((j) => j.status !== "archived");
  return live.find((j) => norm(j.name) === q) ?? live.find((j) => norm(j.name).includes(q) || q.includes(norm(j.name))) ?? null;
}
