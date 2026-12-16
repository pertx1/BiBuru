import { after, NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyStripeSignature } from "@/lib/billing/stripe-core";
import { handleStripeEvent } from "@/lib/billing/webhook";
import { deliverQueued } from "@/lib/email/send";

export const dynamic = "force-dynamic";

/**
 * Webhook de Stripe (público en el proxy; lo protege la firma con `STRIPE_WEBHOOK_SECRET`).
 * Idempotente: el id del evento se reclama en `stripe_events` antes de procesarlo; si algo falla se suelta y se responde
 * 500 para que Stripe lo reintente.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Stripe no está configurado" }, { status: 503 });
  const body = await request.text();
  if (!verifyStripeSignature(body, request.headers.get("stripe-signature"), secret, Math.floor(Date.now() / 1000))) {
    return NextResponse.json({ error: "Firma no válida" }, { status: 400 });
  }
  let event: { id?: unknown; type?: unknown; data?: { object?: unknown } };
  try { event = JSON.parse(body); } catch { return NextResponse.json({ error: "JSON no válido" }, { status: 400 }); }
  if (typeof event.id !== "string" || typeof event.type !== "string" || !event.data) return NextResponse.json({ error: "Evento no válido" }, { status: 400 });

  const admin = createAdminClient();
  const { data: claimed, error } = await admin.from("stripe_events")
    .upsert({ id: event.id.slice(0, 255), type: event.type.slice(0, 120) }, { onConflict: "id", ignoreDuplicates: true }).select("id");
  if (error) { console.error("[stripe] evento:", error.message); return NextResponse.json({ error: "No disponible" }, { status: 500 }); }
  if (!claimed?.length) return NextResponse.json({ received: true, duplicate: true });
  try {
    const r = await handleStripeEvent(admin, event as Parameters<typeof handleStripeEvent>[1]);
    // Correos que haya encolado el evento (cobro fallido, comisión ganada…): salen tras responder a Stripe.
    if (r === "handled") after(() => deliverQueued(admin, { batch: 3 }).then(() => undefined));
    return NextResponse.json({ received: true, [r]: true });
  } catch (e) {
    console.error("[stripe]", event.type, e instanceof Error ? e.message : e);
    await admin.from("stripe_events").delete().eq("id", event.id);
    return NextResponse.json({ error: "No se pudo procesar" }, { status: 500 });
  }
}
