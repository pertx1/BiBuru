"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { nowLocal } from "@/lib/dates";
import { toCents } from "@/lib/money";
import { addMovement, buyJar, createJar, deleteHistoryItem, moveJar, SavingsError, setJarStatus, setMonthlyReminder, setOpening, updateJar, type SavingsCtx } from "@/lib/savings/service";

type Result = { ok: true; message?: string } | { ok: false; error: string };

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida");
const amount = z.string().trim().min(1, "Pon un importe").max(20).transform((v, ctx) => {
  const c = toCents(v);
  if (c === null || c <= 0) { ctx.addIssue({ code: "custom", message: "El importe no es válido" }); return z.NEVER; }
  return c;
});
const note = z.string().trim().max(300).optional();

async function ctx(): Promise<SavingsCtx> {
  const { supabase, workspaceId, userId, timezone } = await getContext();
  return { db: supabase, workspaceId, userId, today: nowLocal(new Date(), timezone).date };
}
const refresh = () => { revalidatePath("/ahorro"); revalidatePath("/"); };
async function run(fn: () => Promise<string | void>): Promise<Result> {
  try { const message = await fn(); refresh(); return { ok: true, message: message || undefined }; }
  catch (e) {
    if (e instanceof SavingsError) return { ok: false, error: e.message };
    console.error("[ahorro]", e instanceof Error ? e.message : e);
    return { ok: false, error: "No se pudo guardar. Inténtalo otra vez." };
  }
}
const first = (e: z.ZodError) => e.issues[0]?.message ?? "Datos no válidos";

export async function saveOpening(input: { amount: string; date: string }): Promise<Result> {
  const p = z.object({ amount: z.string().trim().max(20), date: isoDate }).safeParse(input);
  if (!p.success) return { ok: false, error: first(p.error) };
  const cents = toCents(p.data.amount || "0");
  if (cents === null || cents < 0) return { ok: false, error: "El saldo no es válido" };
  const c = await ctx();
  return run(() => setOpening(c, cents, p.data.date));
}

export async function addPersonalMovement(input: { kind: string; amount: string; date: string; note?: string; businessId?: string | null }): Promise<Result> {
  const p = z.object({ kind: z.enum(["income", "expense", "owner_pay"]), amount, date: isoDate, note, businessId: z.uuid().nullish() }).safeParse(input);
  if (!p.success) return { ok: false, error: first(p.error) };
  if (p.data.kind === "owner_pay" && !p.data.businessId) return { ok: false, error: "Elige de qué negocio te pagas" };
  const c = await ctx();
  return run(async () => { await addMovement(c, { kind: p.data.kind, cents: p.data.amount, on: p.data.date, note: p.data.note, businessId: p.data.businessId }); });
}

const jarSchema = z.object({
  id: z.uuid().optional(), name: z.string().trim().min(1, "Ponle un nombre").max(60), emoji: z.string().trim().max(16).optional(),
  target: amount.or(z.literal("").transform(() => null)), date: isoDate.or(z.literal("")).optional(), notes: z.string().trim().max(1000).optional(), paused: z.boolean().optional(),
});
export async function saveJar(input: z.input<typeof jarSchema>): Promise<Result> {
  const p = jarSchema.safeParse(input);
  if (!p.success) return { ok: false, error: first(p.error) };
  const c = await ctx();
  const j = { name: p.data.name, emoji: p.data.emoji, targetCents: p.data.target, targetDate: p.data.date || null, notes: p.data.notes, status: p.data.paused ? "paused" as const : "active" as const };
  return run(async () => { if (p.data.id) await updateJar(c, p.data.id, j); else await createJar(c, j); });
}

export async function moveToJar(input: { jarId: string; kind: string; amount: string; date: string; note?: string }): Promise<Result> {
  const p = z.object({ jarId: z.uuid(), kind: z.enum(["apartar", "sacar"]), amount, date: isoDate, note }).safeParse(input);
  if (!p.success) return { ok: false, error: first(p.error) };
  const c = await ctx();
  return run(async () => {
    const r = await moveJar(c, { jarId: p.data.jarId, kind: p.data.kind, cents: p.data.amount, on: p.data.date, note: p.data.note });
    return r.status === "achieved" ? `¡Conseguido! ${r.name} ya tiene el objetivo 🎉` : undefined;
  });
}

export async function setJarState(jarId: string, status: string): Promise<Result> {
  const p = z.object({ jarId: z.uuid(), status: z.enum(["active", "paused"]) }).safeParse({ jarId, status });
  if (!p.success) return { ok: false, error: "Datos no válidos" };
  const c = await ctx();
  return run(() => setJarStatus(c, p.data.jarId, p.data.status));
}

export async function markBought(jarId: string): Promise<Result> {
  if (!z.uuid().safeParse(jarId).success) return { ok: false, error: "Datos no válidos" };
  const c = await ctx();
  return run(async () => { const r = await buyJar(c, jarId, c.today); return `${r.label}: comprado y archivado`; });
}

export async function deleteSavingsItem(type: string, id: string): Promise<Result> {
  const p = z.object({ type: z.enum(["personal", "jar"]), id: z.uuid() }).safeParse({ type, id });
  if (!p.success) return { ok: false, error: "Datos no válidos" };
  const c = await ctx();
  return run(() => deleteHistoryItem(c, p.data.type, p.data.id));
}

export async function saveMonthlyReminder(on: boolean): Promise<Result> {
  const c = await ctx();
  return run(() => setMonthlyReminder(c, !!on));
}
