"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContext } from "@/lib/context";
import { cleanUtm } from "@/lib/funnel/events";
import { normalizeWaitCode } from "@/lib/launch/phase";
import { clientIp, ipHash, joinWaitlist, waitlistStatus, type WaitStatus } from "@/lib/launch/server";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";
import { deliverQueued, enqueueEmail } from "@/lib/email/send";
import { getLaunch } from "@/lib/launch/server";
import { todayISO } from "@/lib/dates";

/**
 * Correos al apuntarse (tras responder, con `after`): bienvenida con el puesto y el enlace para invitar y, si llegó con el
 * enlace de alguien, a esa persona «has subido de puesto» (como mucho uno al día: la clave lleva el día). Nunca lanza.
 */
function waitlistEmails(db: AdminClient, email: string, status: WaitStatus | null, ref: string | null) {
  if (!status) return;
  after(async () => {
    try {
      const launch = await getLaunch();
      const ids: string[] = [];
      const w = await enqueueEmail(db, {
        key: `waitlist-welcome:${status.code}`, to: email, kind: "waitlist", template: "waitlist-welcome", priority: 0,
        params: { code: status.code, rank: status.rank, total: status.total, launchAt: launch.launchAt },
      });
      if (w.id) ids.push(w.id);
      if (ref) {
        const { data: inviter } = await db.from("waitlist").select("id, email, user_id").eq("code", ref).maybeSingle();
        const st = inviter ? await waitlistStatus(db, { code: ref }) : null;
        if (inviter && st) {
          const up = await enqueueEmail(db, {
            key: `waitlist-up:${inviter.id}:${todayISO()}`, to: inviter.email, userId: inviter.user_id, kind: "waitlist", template: "waitlist-up", priority: 10,
            params: { code: st.code, rank: st.rank, invites: st.invites },
          });
          if (up.id) ids.push(up.id);
        }
      }
      if (ids.length) await deliverQueued(db, { ids, batch: ids.length });
    } catch (e) {
      console.error("[lista] correo:", e instanceof Error ? e.message : e);
    }
  });
}

export type JoinState = { ok?: boolean; error?: string; email?: string; status?: WaitStatus | null; already?: boolean };

const emailSchema = z.email("Revisa el correo").max(254);
const utmSchema = z.object({ ref: z.string().max(20).optional(), src: z.string().max(80).optional(), medium: z.string().max(80).optional(), campaign: z.string().max(80).optional() });

const LIMIT = "Se ha apuntado mucha gente desde aquí en poco rato. Inténtalo dentro de un rato.";
const FAILED = "No se pudo apuntar. Inténtalo de nuevo en un momento.";

/**
 * Apuntarse a la lista de espera desde la web pública (/lista, bandas de las landings). Sin cuenta: solo el correo.
 * Contra bots: campo trampa invisible (`web`) y un mínimo de 2 s entre cargar y enviar (se responde como si fuera bien).
 * Límite en la base de datos: 10 por IP (huella con sal, nunca la IP) y hora y 600 por hora en total.
 */
export async function joinWaitlistPublic(_prev: JoinState, fd: FormData): Promise<JoinState> {
  const started = Number(fd.get("t") ?? 0);
  const raw = String(fd.get("email") ?? "").trim();
  if (String(fd.get("web") ?? "") !== "" || !started || Date.now() - started < 2000) return { ok: true, email: raw, status: null };
  const e = emailSchema.safeParse(raw.toLowerCase());
  if (!e.success) return { error: e.error.issues[0]?.message ?? "Revisa el correo", email: raw };
  const u = utmSchema.safeParse({ ref: fd.get("ref") ?? undefined, src: fd.get("src") ?? undefined, medium: fd.get("medium") ?? undefined, campaign: fd.get("campaign") ?? undefined });
  const utm = u.success ? u.data : {};
  try {
    const db = createAdminClient();
    const h = await headers();
    const r = await joinWaitlist(db, {
      email: e.data, userId: null, ref: normalizeWaitCode(utm.ref), source: cleanUtm(utm.src ?? "") ?? null, medium: cleanUtm(utm.medium ?? "") ?? null,
      campaign: cleanUtm(utm.campaign ?? "") ?? null, ipHash: ipHash(clientIp(h)),
    });
    if (r.status === "limit") return { error: LIMIT, email: raw };
    // Ya apuntado: se confirma sin decir el puesto (cualquiera podría mirar el de otro correo); el enlace propio no se revela.
    if (r.status === "exists") return { ok: true, already: true, email: e.data, status: null };
    const status = await waitlistStatus(db, { code: r.code });
    waitlistEmails(db, e.data, status, normalizeWaitCode(utm.ref));
    return { ok: true, email: e.data, status };
  } catch (err) {
    console.error("[lista]", err instanceof Error ? err.message : err);
    return { error: FAILED, email: raw };
  }
}

/** Apuntarse con un toque desde la app (con sesión): usa el correo de la cuenta. Devuelve su puesto. */
export async function joinWaitlistMe(input: { ref?: string | null; src?: string | null }): Promise<{ ok: true; status: WaitStatus } | { ok: false; error: string }> {
  const u = utmSchema.safeParse({ ref: input?.ref ?? undefined, src: input?.src ?? undefined });
  const { userId, email } = await getContext();
  const e = emailSchema.safeParse((email ?? "").toLowerCase());
  if (!e.success) return { ok: false, error: "Tu cuenta no tiene un correo válido." };
  try {
    const db = createAdminClient();
    const h = await headers();
    const r = await joinWaitlist(db, {
      email: e.data, userId, ref: normalizeWaitCode(u.success ? u.data.ref : null), source: (u.success && cleanUtm(u.data.src ?? "")) || "app",
      medium: null, campaign: null, ipHash: ipHash(clientIp(h)),
    });
    if (r.status === "limit") return { ok: false, error: LIMIT };
    const status = await waitlistStatus(db, { userId });
    if (!status) return { ok: false, error: FAILED };
    if (r.status === "ok") waitlistEmails(db, e.data, status, normalizeWaitCode(u.success ? u.data.ref : null));
    revalidatePath("/", "layout");
    return { ok: true, status };
  } catch (err) {
    console.error("[lista] app:", err instanceof Error ? err.message : err);
    return { ok: false, error: FAILED };
  }
}
