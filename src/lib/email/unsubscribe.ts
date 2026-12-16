/**
 * Enlace de baja firmado (HMAC-SHA256) para los correos de marketing. Puro (con tests): el secreto lo pasa quien llama.
 * Token = base64url(correo) + "." + 22 caracteres de la firma. No caduca (una baja tiene que funcionar siempre) y no
 * permite nada más que darse de baja o volver a apuntarse a los correos de ese mismo correo.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

const sig = (email: string, secret: string) => createHmac("sha256", secret).update(`unsub|${email}`).digest("base64url").slice(0, 22);

export function cleanEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function unsubscribeToken(email: string, secret: string): string {
  const e = cleanEmail(email);
  return `${Buffer.from(e, "utf8").toString("base64url")}.${sig(e, secret)}`;
}

/** Correo del token si la firma es buena; si no, null. Comparación en tiempo constante. */
export function verifyUnsubscribeToken(token: string | null | undefined, secret: string): string | null {
  if (!token || !secret || token.length > 600) return null;
  const [b64, given] = token.split(".");
  if (!b64 || !given || !/^[A-Za-z0-9_-]+$/.test(b64)) return null;
  let email: string;
  try { email = Buffer.from(b64, "base64url").toString("utf8"); } catch { return null; }
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email !== cleanEmail(email) || email.length > 254) return null;
  const want = Buffer.from(sig(email, secret), "utf8");
  const got = Buffer.from(given, "utf8");
  return got.length === want.length && timingSafeEqual(got, want) ? email : null;
}

/** Enlace de la página /baja (lo que se ve en el pie del correo). */
export const unsubscribePageUrl = (origin: string, token: string) => `${origin.replace(/\/+$/, "")}/baja?t=${encodeURIComponent(token)}`;
/** Enlace «un clic» de la cabecera List-Unsubscribe (RFC 8058: el cliente de correo hace POST sin abrir nada). */
export const unsubscribeOneClickUrl = (origin: string, token: string) => `${origin.replace(/\/+$/, "")}/api/email/baja?t=${encodeURIComponent(token)}`;

/** Secreto de las bajas: `EMAIL_UNSUB_SECRET` o, si no, uno que ya existe en el servidor. null = no se puede firmar. */
export function unsubscribeSecret(env: Record<string, string | undefined>): string | null {
  return env.EMAIL_UNSUB_SECRET?.trim() || env.CRON_SECRET?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
}

/** «an***@gm***.com»: para los registros del servidor (nunca el correo completo de otra persona). */
export function maskEmail(email: string): string {
  const [local = "", domain = ""] = email.split("@");
  const [host = "", ...rest] = domain.split(".");
  const cut = (s: string) => (s.length <= 2 ? `${s.slice(0, 1)}***` : `${s.slice(0, 2)}***`);
  return `${cut(local)}@${cut(host)}${rest.length ? `.${rest.join(".")}` : ""}`;
}
