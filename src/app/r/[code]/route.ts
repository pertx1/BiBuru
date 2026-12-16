import { NextResponse, type NextRequest } from "next/server";
import { normalizeCode, REF_COOKIE, REF_COOKIE_DAYS } from "@/lib/billing/affiliate-code";

/**
 * Enlace de afiliado `/r/<código>`: guarda el código 60 días en una cookie y lleva a crear la cuenta.
 * Al entrar por primera vez con sesión, el proxy registra quién la trajo (`referral_claim`) y borra la cookie.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeCode(decodeURIComponent((await params).code));
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "?modo=crear";
  const res = NextResponse.redirect(url);
  if (code) {
    res.cookies.set(REF_COOKIE, code, {
      httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/", maxAge: REF_COOKIE_DAYS * 86_400,
    });
  }
  return res;
}
