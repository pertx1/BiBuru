/** Códigos de afiliado y cookie del enlace /r/<código>. Puro (sin Zod): lo usan la ruta, el proxy y el panel. */

export const REF_COOKIE = "bb_ref";
/** La cookie dura 60 días: si se registra dentro de ese plazo, el registro cuenta para el afiliado. */
export const REF_COOKIE_DAYS = 60;
/** Misma regla que la base de datos (`affiliates.code`). */
export const CODE_RE = /^[a-z0-9][a-z0-9-]{2,23}$/;

export function normalizeCode(raw: string | null | undefined): string | null {
  const c = (raw ?? "").trim().toLowerCase();
  return CODE_RE.test(c) ? c : null;
}

/** Propuesta de código a partir del nombre o del correo («Ane Pérez» → «ane-perez»). */
export function suggestCode(name: string): string {
  const base = name
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().split("@")[0]
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 20);
  return base.length >= 3 ? base : `${base || "amiga"}-bibu`.slice(0, 20);
}

/** Enlace público del afiliado (el dominio sale de la petición; en producción bi-buru.vercel.app). */
export function referralLink(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/r/${code}`;
}
