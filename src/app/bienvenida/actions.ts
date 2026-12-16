"use server";

import { after } from "next/server";
import { getContext } from "@/lib/context";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmailNow } from "@/lib/email/send";
import { isOwner } from "@/lib/owner-server";
import { KINDS } from "@/lib/onboarding/catalog";
import { formatDate, todayISO } from "@/lib/dates";
import { expenseCategoriesFor, firstSteps, goalFor, letterDate, needsBusiness, normalizeQuietDays, uiPrefsFor } from "@/lib/onboarding/plan";
import { answersSchema, progressSchema } from "@/lib/onboarding/schema";
import type { Stage } from "@/lib/onboarding/catalog";
import { routeFor } from "@/lib/ruta/catalog";
import type { Json } from "@/lib/supabase/database.types";

type Result = { ok: true; created: string[] } | { ok: false; error: string };

/** Guarda por dónde va (si cierra la app, sigue ahí). Nunca falla en voz alta: es solo comodidad. */
export async function saveOnboardingProgress(input: unknown): Promise<void> {
  const p = progressSchema.safeParse(input);
  if (!p.success) return;
  const { supabase, userId } = await getContext();
  const a = p.data.answers;
  const patch: { onboarding_step: string; onboarding: Json; display_name?: string; use_cases?: string[]; age_range?: string | null; heard_from?: string | null; heard_from_other?: string | null } = { onboarding_step: p.data.step, onboarding: a as Json };
  if (a.name) patch.display_name = a.name;
  if (a.useCases) patch.use_cases = a.useCases;
  if (a.ageRange !== undefined) patch.age_range = a.ageRange;
  if (a.heardFrom !== undefined) { patch.heard_from = a.heardFrom; patch.heard_from_other = a.heardFrom === "other" ? a.heardFromOther || null : null; }
  await supabase.from("profiles").update(patch).eq("user_id", userId).is("onboarded_at", null);
}

/**
 * Termina el onboarding: guarda el perfil de la persona y crea su primer perfil (negocio, marca o canal) con sus módulos,
 * la meta y los «Primeros pasos». Se reclama antes (onboarding_step = 'building') para no crear nada dos veces.
 */
export async function finishOnboarding(input: unknown): Promise<Result> {
  const p = answersSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Revisa las respuestas" };
  const a = p.data;
  const { supabase, userId, workspaceId } = await getContext();

  // Compare-and-set sobre el paso actual (sin `or` en un UPDATE: PostgREST lo resuelve mal).
  const { data: current } = await supabase.from("profiles").select("onboarding_step, onboarded_at").eq("user_id", userId).maybeSingle();
  if (!current || current.onboarded_at || current.onboarding_step === "building") return { ok: true, created: [] }; // ya hecho o en marcha en otra pestaña
  // Avisos y silencio: solo columnas que ya existían en el perfil (las mismas que Ajustes › Avisos).
  const alerts = a.alerts ? {
    daily_digest_enabled: a.alerts.digest, task_reminders_enabled: a.alerts.tasks,
    overdue_alert_enabled: a.alerts.overdue, social_alerts_enabled: a.alerts.social,
  } : {};
  const quiet = {
    ...(a.quiet ? { quiet_hours_start: a.quiet.start, quiet_hours_end: a.quiet.end } : {}),
    ...(a.quietDays ? { quiet_days: normalizeQuietDays(a.quietDays) } : {}),
  };
  // Edad y origen: se pueden saltar (null). El texto de «Otro» solo si eligió «Otro».
  const about = {
    age_range: a.ageRange ?? null, heard_from: a.heardFrom ?? null,
    heard_from_other: a.heardFrom === "other" ? a.heardFromOther?.trim() || null : null,
  };
  const saved = { start: a.start ?? null, stage: a.stage, statements: a.statements, goalNetwork: a.goalNetwork ?? null, pledged: a.pledged === true } as Json;
  let claim = supabase.from("profiles")
    .update({ onboarding_step: "building", display_name: a.name, use_cases: a.useCases, daily_digest_time: a.digestTime, onboarding: saved, streak_alert_enabled: a.streak !== false, ...about, ...alerts, ...quiet })
    .eq("user_id", userId).is("onboarded_at", null);
  claim = current.onboarding_step === null ? claim.is("onboarding_step", null) : claim.eq("onboarding_step", current.onboarding_step);
  const { data: claimed, error: claimErr } = await claim.select("id");
  if (claimErr) { console.error("[onboarding] claim:", claimErr.message); return { ok: false, error: "No se pudo guardar. Inténtalo otra vez." }; }
  if (!claimed?.length) return { ok: true, created: [] }; // otra pestaña ganó la carrera

  const created: string[] = [];
  try {
    let businessId: string | null = null;
    let adapt: Parameters<typeof uiPrefsFor>[0] = null;
    const biz = needsBusiness(a.useCases) ? a.business : null;
    if (biz) {
      const owner = await isOwner();
      // Producción: solo el dueño la enciende, y en «Ropa personalizada» solo si estampa.
      const apparelMode = biz.kind === "custom_apparel" ? biz.apparelMode ?? null : null;
      const modules = owner && apparelMode !== "stock" ? biz.modules : biz.modules.filter((m) => m !== "production");
      const kind = KINDS.find((k) => k.id === biz.kind);
      const spec = goalFor(modules);
      const goalTitle = spec && a.goal ? spec.title(a.goal, spec.type === "followers" ? a.goalNetwork : null) : null;
      const { data, error } = await supabase.from("businesses").insert({
        workspace_id: workspaceId, user_id: userId, name: biz.name, color: biz.color, icon: kind?.icon ?? "briefcase",
        kind: biz.kind, modules, apparel_mode: apparelMode, onboarded_at: new Date().toISOString(), goal_hint: goalTitle, production_enabled: modules.includes("production"),
      }).select("id").single();
      if (error) throw new Error(`negocio: ${error.message}`);
      businessId = data.id;
      adapt = { kind: biz.kind, modules };
      created.push(`Tu perfil «${biz.name}»`);

      if (spec && a.goal && goalTitle) {
        const revenue = spec.type === "revenue";
        const { error: gErr } = await supabase.from("goals").insert({
          workspace_id: workspaceId, user_id: userId, business_id: businessId, title: goalTitle,
          measure_type: revenue ? "euros" : "number", target_value: a.goal * 100, auto_source: revenue ? "income" : null,
          period_start: revenue ? new Date().toISOString().slice(0, 10) : null,
        });
        if (gErr) console.error("[onboarding] objetivo:", gErr.message); else created.push(`Tu objetivo: ${goalTitle.toLowerCase()}`);
      }

      // Categorías de gasto propias del tipo (la tabla ya existe; si el nombre está, no se duplica).
      const cats = expenseCategoriesFor(biz.kind, modules);
      if (cats.length) {
        const { error: cErr } = await supabase.from("expense_categories")
          .upsert(cats.map((c) => ({ workspace_id: workspaceId, user_id: userId, ...c })), { onConflict: "workspace_id,name", ignoreDuplicates: true });
        if (cErr) console.error("[onboarding] categorías:", cErr.message); else created.push(`Gastos con ${cats.map((c) => c.name.toLowerCase()).join(" y ")}`);
      }
    }

    // La app se adapta: barra inferior e Inicio según el tipo y lo encendido. Solo esta cuenta nueva y sin pisar nada guardado.
    // Cuentas que no son del dueño: barra simple «Inicio · Vender · Crear · Tareas · Más» (ver `src/lib/features.ts`).
    // El punto de partida («¿Ya vendes, ya creas o empiezas de cero?») solo reordena, y solo en cuentas que no son del dueño.
    const simple = !(await isOwner());
    const ui = uiPrefsFor(adapt, { simple, start: simple ? a.start ?? null : null });
    const { error: uiErr } = await supabase.from("user_ui_prefs").upsert(
      { user_id: userId, workspace_id: workspaceId, mobile_tabs: ui.mobile_tabs, home_widgets: ui.home_widgets as unknown as Json, seeded_widgets: ui.seeded_widgets },
      { onConflict: "user_id,workspace_id", ignoreDuplicates: true },
    );
    if (uiErr) console.error("[onboarding] inicio y barra:", uiErr.message); else created.push("Inicio y barra inferior a tu medida");

    const steps = firstSteps({ useCases: a.useCases, statements: a.statements, business: biz });
    if (steps.length) {
      const { error } = await supabase.from("tasks").insert(steps.map((title) => ({ workspace_id: workspaceId, user_id: userId, title, priority: 2, business_id: businessId })));
      if (error) console.error("[onboarding] primeros pasos:", error.message); else created.push(`${steps.length} primeros pasos en Tareas`);
    }
    // La carta al futuro: una tarea para dentro de 3 meses con la carta dentro (nunca se guarda la firma dibujada).
    const letter = a.letter?.trim();
    if (letter) {
      const today = todayISO();
      const { error } = await supabase.from("tasks").insert({
        workspace_id: workspaceId, user_id: userId, business_id: businessId, priority: 2,
        title: `Lee la carta que te escribiste el ${formatDate(today)}`, notes: letter, due_date: letterDate(today),
      });
      if (error) console.error("[onboarding] carta:", error.message); else created.push(`Tu carta, de vuelta el ${formatDate(letterDate(today))}`);
    }
    // La Ruta: la que encaja con el tipo y la etapa; terminar la bienvenida es su primera misión (hoy cuenta para la racha).
    const route = routeFor(biz?.kind ?? null, (a.stage ?? null) as Stage | null, !!biz, a.start ?? null);
    const { error: rErr } = await supabase.from("ruta_progress").upsert(
      { workspace_id: workspaceId, user_id: userId, route_id: route, missions: { start: todayISO() }, started_on: todayISO() },
      { onConflict: "user_id,workspace_id", ignoreDuplicates: true },
    );
    if (rErr) console.error("[onboarding] ruta:", rErr.message); else created.push("Tu ruta con la primera misión hecha");
    if (!a.alerts || a.alerts.digest) created.push(`Resumen diario a las ${a.digestTime}`);

    const { error: doneErr } = await supabase.from("profiles").update({ onboarding_step: "done", onboarded_at: new Date().toISOString() }).eq("user_id", userId);
    if (doneErr) throw new Error(`perfil: ${doneErr.message}`);
  } catch (e) {
    console.error("[onboarding] terminar:", e instanceof Error ? e.message : e);
    await supabase.from("profiles").update({ onboarding_step: "promise" }).eq("user_id", userId).is("onboarded_at", null);
    return { ok: false, error: "No se pudo preparar todo. Inténtalo otra vez." };
  }
  // Correo de bienvenida (tras responder; una vez por cuenta). El dueño no lo recibe: para él nada cambia.
  const { email } = await getContext();
  if (email && !(await isOwner())) {
    after(async () => {
      try {
        await sendEmailNow(createAdminClient(), { key: `welcome:${userId}`, to: email, userId, kind: "account", template: "account-welcome", params: { name: a.name } });
      } catch (e) { console.error("[onboarding] correo:", e instanceof Error ? e.message : e); }
    });
  }
  // Sin revalidatePath: re-renderizaría /bienvenida (ya hecha → a Inicio) y se saltaría la promesa. «Entrar» hace refresh.
  return { ok: true, created };
}
