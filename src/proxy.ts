import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasAccess } from "@/lib/allowed-emails";
import { getPublicEnv } from "@/lib/env-public";
import { blockedRedirect, featuresFor } from "@/lib/features";
import { isOwnerEmail } from "@/lib/owner";
import { normalizeCode, REF_COOKIE } from "@/lib/billing/affiliate-code";
import { parseAtPath } from "@/lib/bio/slug";

const PUBLIC_PATHS = ["/conoce", "/v", "/empieza", "/vende", "/crea", "/test", "/tiendas", "/centros", "/calculadoras", "/marcas", "/u", "/api/funnel", "/precios", "/lista", "/baja", "/api/email/baja", "/r", "/api/stripe/webhook", "/login", "/auth/confirm", "/offline", "/privacidad", "/terminos", "/api/antola", "/api/cron", "/api/compartir", "/api/widget", "/api/bio", "/api/mcp", "/.well-known"];

/**
 * Refresca la sesión de Supabase en cada petición y manda a /login a quien no
 * haya entrado o no esté en ALLOWED_EMAILS.
 */
export async function proxy(request: NextRequest) {
  // Link in bio: /@usuario (y /@usuario/kit) es una página pública servida por /u/usuario. Una carpeta «@…» en app/
  // sería un slot de rutas paralelas, por eso se reescribe aquí (antes de pedir la sesión: no la necesita).
  const at = parseAtPath(request.nextUrl.pathname);
  if (at) {
    const url = request.nextUrl.clone();
    url.pathname = `/u/${at.slug}${at.kit ? "/kit" : ""}`;
    return NextResponse.rewrite(url);
  }
  let response = NextResponse.next({ request });
  const env = getPublicEnv();

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(items) {
          items.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getClaims valida el JWT en local (rápido) y renueva el token si caduca.
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : null;
  const allowed = email !== null && hasAccess(email);

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!allowed && !isPublic) {
    const url = request.nextUrl.clone();
    // La portada sin sesión es la presentación pública; el resto de pantallas, al acceso.
    url.pathname = pathname === "/" && !email ? "/conoce" : "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (allowed && pathname === "/login" && !request.nextUrl.searchParams.has("error")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }
  // Secciones que esta cuenta no tiene (Noticias, Favoritos, Proyectos… solo del dueño): a Inicio o a la sección padre.
  if (allowed) {
    const to = blockedRedirect(pathname, featuresFor({ owner: isOwnerEmail(email) }));
    if (to) {
      const url = request.nextUrl.clone();
      url.pathname = to;
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  // Llegó por un enlace de afiliado (/r/<código>) y ya tiene sesión: se registra quién la trajo (la función de la base de datos
  // solo lo acepta en cuentas nuevas, una vez y con un afiliado aprobado) y se borra la cookie.
  const ref = allowed ? request.cookies.get(REF_COOKIE)?.value : undefined;
  if (ref !== undefined) {
    const code = normalizeCode(ref);
    const { error } = code ? await supabase.rpc("referral_claim", { p_code: code }) : { error: null };
    if (!error) response.cookies.delete(REF_COOKIE);
  }
  return response;
}

export const config = {
  // Excluye estáticos, iconos, manifest y el service worker.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};
