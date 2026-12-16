import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { CODE_RE, destinationUrl } from "@/lib/attribution/links";
import { getPublicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

const notFound = () => new NextResponse(
  "<!doctype html><html lang=\"es\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Enlace no disponible</title>"
  + "<body style=\"font-family:system-ui,sans-serif;max-width:28rem;margin:20vh auto;padding:0 16px;text-align:center;color:#13203f\"><h1 style=\"font-size:1.5rem\">Este enlace ya no está disponible</h1>"
  + "<p style=\"color:#55607a\">Puede que lo hayan quitado. Escribe directamente a quien te lo pasó.</p></body></html>",
  { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } },
);

/**
 * Enlace de seguimiento de una publicación (público, sin sesión): cuenta el clic y redirige a WhatsApp (con el código
 * en el mensaje), Instagram o la tienda. La base solo expone `track_link_click(code)` a anon: nada más se puede leer.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  if (!CODE_RE.test(code)) return notFound();
  const env = getPublicEnv();
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc("track_link_click", { p_code: code });
  if (error) { console.error("[enlace] clic:", error.message); return notFound(); }
  const row = data?.[0];
  const to = row ? destinationUrl(row.dest_kind, row.dest_value, row.code) : null;
  if (!to) return notFound();
  return NextResponse.redirect(to, { status: 302, headers: { "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex" } });
}
