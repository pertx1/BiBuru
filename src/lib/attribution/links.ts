/**
 * Atribución contenido → ventas: enlaces de seguimiento por publicación (/v/<código>) y «esta publicación trajo…».
 * Lógica pura, sin Zod: vale en el cliente, en la ruta pública y en los tests.
 */
import { formatEUR } from "@/lib/money";
import { igUser, waPhone } from "@/lib/orders/reminder";

export const DEST_KINDS = ["whatsapp", "instagram", "url"] as const;
export type DestKind = (typeof DEST_KINDS)[number];
export const DEST_LABELS: Record<DestKind, string> = { whatsapp: "WhatsApp", instagram: "Mensaje de Instagram", url: "Tu tienda o web" };

/** Sin 0/o ni 1/l/i: se puede dictar o copiar a mano sin confundirse. */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const CODE_RE = /^[a-z0-9]{6,12}$/;

/** Código corto y aleatorio (7 caracteres ≈ 27 000 millones de combinaciones). */
export function generateCode(length = 7, random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = random(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

/** Tienda o web: solo http(s) públicas, sin usuario ni contraseña en la dirección. null si no vale. */
export function normalizeUrl(raw: string | null | undefined): string | null {
  let t = (raw ?? "").trim();
  if (!t) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = `https://${t}`;
  try {
    const u = new URL(t);
    if ((u.protocol !== "https:" && u.protocol !== "http:") || u.username || u.password || !u.hostname.includes(".")) return null;
    const s = u.toString();
    return s.length <= 500 ? s : null;
  } catch { return null; }
}

/** Valor del destino ya limpio (teléfono para wa.me, usuario sin @, URL completa) o null si no vale. */
export function normalizeDest(kind: DestKind, raw: string | null | undefined): string | null {
  if (kind === "whatsapp") return waPhone(raw);
  if (kind === "instagram") return igUser(raw);
  return normalizeUrl(raw);
}

/** Mensaje que llega escrito en WhatsApp: así sabes de qué publicación viene el pedido. */
export function arrivalMessage(code: string): string {
  return `¡Hola! Vengo de tu publicación (ref. ${code.toUpperCase()}) y me interesa.`;
}

/** Adónde redirige /v/<código>. Si el destino guardado ya no vale, null (la ruta enseña «enlace no disponible»). */
export function destinationUrl(kind: string, value: string, code: string): string | null {
  if (kind === "whatsapp") { const p = waPhone(value); return p ? `https://wa.me/${p}?text=${encodeURIComponent(arrivalMessage(code))}` : null; }
  if (kind === "instagram") { const u = igUser(value); return u ? `https://ig.me/m/${u}` : null; }
  if (kind === "url") {
    const u = normalizeUrl(value);
    if (!u) return null;
    const url = new URL(u);
    if (!url.searchParams.has("utm_source")) { url.searchParams.set("utm_source", "biburu"); url.searchParams.set("utm_content", code); }
    return url.toString();
  }
  return null;
}

/** Dirección pública del enlace (sin protocolo para enseñarla corta: «biburu.app/v/abc1234»). */
export function trackingUrl(origin: string, code: string): string {
  return `${origin.replace(/\/+$/, "")}/v/${code}`;
}
export const shortUrl = (url: string) => url.replace(/^https?:\/\//, "");

export type Attribution = { orders: number; cents: number };

/** «Esta publicación trajo 3 pedidos y 89,70 €» (o que aún no trajo ninguno). */
export function attributionLine(a: Attribution | null | undefined, subject = "Esta publicación"): string {
  if (!a || a.orders <= 0) return `${subject} aún no tiene pedidos apuntados.`;
  return `${subject} trajo ${a.orders} ${a.orders === 1 ? "pedido" : "pedidos"} y ${formatEUR(a.cents)}`;
}

/** Ranking «Lo que más vendió»: por importe, luego por nº de pedidos; solo las que trajeron algo. */
export function topSellers<T extends { id: string }>(posts: T[], attr: Record<string, Attribution>, limit = 5): (T & Attribution)[] {
  return posts.flatMap((p) => (attr[p.id]?.orders ? [{ ...p, ...attr[p.id] }] : []))
    .sort((a, b) => b.cents - a.cents || b.orders - a.orders)
    .slice(0, limit);
}

/** Conversión clic → pedido en % (null si no hay clics). */
export function conversionPct(clicks: number, orders: number): number | null {
  return clicks > 0 ? Math.round((orders / clicks) * 1000) / 10 : null;
}
