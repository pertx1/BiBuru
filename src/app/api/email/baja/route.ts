import { NextResponse, type NextRequest } from "next/server";
import { setUnsubscribed } from "@/lib/email/suppress";
import { unsubscribeSecret, verifyUnsubscribeToken } from "@/lib/email/unsubscribe";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Baja «con un clic» (RFC 8058): Gmail y Apple Mail hacen POST aquí desde la cabecera `List-Unsubscribe` sin abrir nada.
 * Público en el proxy; lo protege la firma del enlace. Un GET (alguien que abre el enlace) va a la página /baja, que pide confirmar.
 */
export async function POST(request: NextRequest) {
  const secret = unsubscribeSecret(process.env);
  const email = secret ? verifyUnsubscribeToken(request.nextUrl.searchParams.get("t"), secret) : null;
  if (!email) return NextResponse.json({ error: "Enlace no válido" }, { status: 400 });
  const ok = await setUnsubscribed(createAdminClient(), email, true).catch(() => false);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "No se pudo" }, { status: 500 });
}

export function GET(request: NextRequest) {
  const t = request.nextUrl.searchParams.get("t") ?? "";
  return NextResponse.redirect(new URL(`/baja?t=${encodeURIComponent(t)}`, request.url), 303);
}
