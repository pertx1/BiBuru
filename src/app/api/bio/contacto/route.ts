import { NextResponse, type NextRequest } from "next/server";
import { contactSchema } from "@/lib/bio/schema";
import { planForUserId } from "@/lib/bio/service";
import { can } from "@/lib/billing/plans";
import { createDealFrom } from "@/lib/marketplace/deals-bridge";
import { webPushSender } from "@/lib/notifications/push";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * «Trabaja conmigo» de una página de bio (público). Defensa en capas:
 * 1) honeypot y envío demasiado rápido → «ok» sin guardar nada (el robot no aprende);
 * 2) límite por IP en memoria (mejor esfuerzo, por instancia; la IP no se guarda);
 * 3) página publicada, con contacto y ACTIVA por plan (linkInBio);
 * 4) límite por página en la base de datos (5/hora, 20/día) dentro de `bio_inquiry_submit`.
 * Guarda en `bio_inquiries` y, si existe el puente con Colaboraciones, crea una «propuesta». Avisa a la dueña.
 */
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_PER_IP = 5;

function limited(ip: string, now = Date.now()) {
  const list = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_IP) { hits.set(ip, list); return true; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  const raw = await request.json().catch(() => null);
  const p = contactSchema.safeParse(raw);
  if (!p.success) return json({ ok: false, error: p.error.issues[0]?.message ?? "Revisa los datos" }, 400);
  const d = p.data;
  if (d.web || (d.t && Date.now() - d.t < 3000)) return json({ ok: true });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return json({ ok: false, error: "Has enviado varias propuestas seguidas. Prueba en un rato." }, 429);

  let admin;
  try { admin = createAdminClient(); } catch { return json({ ok: false, error: "No se pudo enviar ahora. Prueba más tarde." }, 503); }
  const { data: page } = await admin.from("bio_pages").select("id, user_id, workspace_id, display_name, published, show_contact").eq("slug", d.slug.toLowerCase()).maybeSingle();
  if (!page || !page.published || !page.show_contact || !can(await planForUserId(admin, page.user_id), "linkInBio")) {
    return json({ ok: false, error: "Esta página no admite propuestas ahora mismo." }, 404);
  }
  const { data: id, error } = await admin.rpc("bio_inquiry_submit", {
    p_slug: d.slug.toLowerCase(), p_name: d.name, p_email: d.email, p_company: d.company, p_message: d.message, p_budget: d.budget,
  });
  if (error || !id) {
    if (error?.message.includes("rate_limited")) return json({ ok: false, error: "Esta página ha recibido muchas propuestas hoy. Prueba mañana." }, 429);
    console.error("[bio] contacto:", error?.message);
    return json({ ok: false, error: "No se pudo enviar. Prueba en un rato." }, 500);
  }
  // Colaboración en estado «propuesta» (si la rama de Colaboraciones registró su puente) y aviso. Nada de esto bloquea la respuesta.
  try {
    const ref = await createDealFrom(admin, {
      source: "bio", workspaceId: page.workspace_id, userId: page.user_id, stage: "proposal", brandName: d.company || d.name, title: `Propuesta de ${d.company || d.name}`,
      amountCents: null, productNote: null, contactEmail: d.email, notes: [d.message, d.budget && `Presupuesto: ${d.budget}`].filter(Boolean).join("\n\n"), ref: `bio_inquiries:${id}`,
    });
    if (ref) await admin.from("bio_inquiries").update({ deal_ref: ref }).eq("id", id);
    const key = `bio-inquiry:${id}`;
    const { data: claimed } = await admin.from("notification_log").upsert({ user_id: page.user_id, dedupe_key: key, kind: "bio" }, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true }).select("id");
    const { data: subs } = claimed?.length ? await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", page.user_id) : { data: [] };
    if (subs?.length) {
      const send = webPushSender();
      await Promise.all(subs.map((s) => send(s, { title: "Nueva propuesta de colaboración", body: `${d.company || d.name} te ha escrito desde tu link in bio.`, url: "/bio#propuestas", kind: "bio", tag: key })));
    }
  } catch (e) {
    console.error("[bio] tras contacto:", e instanceof Error ? e.message : e);
  }
  return json({ ok: true });
}
