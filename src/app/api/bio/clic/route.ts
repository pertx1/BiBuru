import { NextResponse, type NextRequest } from "next/server";
import { productWhatsappUrl } from "@/lib/bio/slug";
import { loadPublicBio } from "@/lib/bio/service";
import { normalizeSlug } from "@/lib/bio/slug";
import { createClient } from "@/lib/supabase/server";

/**
 * Botón de una página de bio: cuenta el clic (agregado por día, sin datos personales) y redirige a SU enlace.
 * Nunca redirige a una URL que venga en la petición (sin redirección abierta): solo a la guardada en el botón
 * o a WhatsApp con el número de la página.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const slug = normalizeSlug(sp.get("s") ?? "");
  const linkId = sp.get("l") ?? "";
  const back = new URL(slug ? `/@${slug}` : "/conoce", request.nextUrl.origin);
  if (!slug || !UUID.test(linkId)) return NextResponse.redirect(back, 302);
  const v = await loadPublicBio(slug);
  const link = v?.active ? v.bio.links.find((l) => l.id === linkId) : null;
  if (!v || !link) return NextResponse.redirect(back, 302);
  const target = link.url ?? (link.kind === "product" && v.bio.whatsapp ? productWhatsappUrl(v.bio.whatsapp, link.label, link.priceCents) : null);
  if (!target) return NextResponse.redirect(back, 302);
  try {
    const supabase = await createClient();
    await supabase.rpc("bio_click", { p_link: linkId });
  } catch (e) {
    console.error("[bio] clic:", e instanceof Error ? e.message : e);
  }
  const res = NextResponse.redirect(target, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
