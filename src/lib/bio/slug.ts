/**
 * Link in bio: nombres de usuario y enlaces. Puro y sin Zod (lo usan el editor, el servidor y el proxy).
 * Misma lista de reservados que `bio_slug_reserved` en la migración 20261217000301 (un test lo comprueba contra src/app).
 */
export const RESERVED_SLUGS: readonly string[] = [
  "admin", "administrador", "ahorro", "ajustes", "api", "app", "auth", "aviso", "ayuda", "bandeja", "bienvenida", "bio", "biburu", "blog", "buru", "buscar",
  "calendario", "chat", "colabs", "colaboraciones", "conoce", "contacto", "correo", "crea", "crear", "cuenta", "dueno", "empieza", "equipo", "favoritos",
  "help", "inicio", "legal", "login", "logout", "marca", "marcas", "mas", "media", "mediakit", "negocios", "notas", "noticias", "objetivos", "offline",
  "ofertas", "oficial", "planes", "precios", "privacidad", "proyectos", "redes", "registro", "revision", "root", "ruta", "soporte", "static", "support",
  "tareas", "terminos", "test", "tienda", "u", "vende", "vender", "www", "calculadoras", "centros", "embudo", "tiendas", "v", "aprender", "afiliados", "anuncios", "r",
  "lista", "lanzamiento", "baja", "estudio",
];

import { formatEUR } from "@/lib/money";

const SLUG_RE = /^[a-z0-9](?:[a-z0-9._-]{1,28}[a-z0-9])$/;

/** Pasa lo que escribe la persona a un nombre válido en lo posible («@María.López» → «maria.lopez»). */
export function normalizeSlug(raw: string): string {
  return raw.trim().replace(/^@+/, "").normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9._-]/g, "");
}

/** Error en español o null si vale. */
export function slugError(slug: string): string | null {
  if (slug.length < 3) return "Mínimo 3 caracteres.";
  if (slug.length > 30) return "Máximo 30 caracteres.";
  if (!SLUG_RE.test(slug) || slug.includes("..")) return "Solo letras, números, puntos, guiones y guiones bajos (sin empezar ni acabar con ellos).";
  if (RESERVED_SLUGS.includes(slug)) return "Ese nombre está reservado. Prueba otro.";
  return null;
}

/** «/@slug» o «/@slug/kit» → slug (y si es el media kit). null si no es una página de bio. */
export function parseAtPath(pathname: string): { slug: string; kit: boolean } | null {
  const m = /^\/@([^/]+)(\/kit)?\/?$/.exec(pathname);
  if (!m) return null;
  let slug: string;
  try { slug = decodeURIComponent(m[1]).toLowerCase(); } catch { return null; }
  return SLUG_RE.test(slug) ? { slug, kit: !!m[2] } : null;
}

export const LINK_KINDS = ["link", "whatsapp", "instagram", "tiktok", "youtube", "shop", "product"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export const LINK_KIND_LABEL: Record<LinkKind, string> = {
  link: "Enlace", whatsapp: "WhatsApp", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", shop: "Tienda (Shopify u otra)", product: "Producto destacado",
};
/** Qué se pide en el campo del enlace según el tipo. */
export const LINK_INPUT_HINT: Record<LinkKind, string> = {
  link: "https://…", whatsapp: "Tu número con prefijo: 34600111222", instagram: "Tu usuario: @tuusuario", tiktok: "Tu usuario: @tuusuario",
  youtube: "https://youtube.com/@…", shop: "https://tutienda.myshopify.com", product: "Enlace opcional (si no, se pide por WhatsApp)",
};

/** Solo dígitos, con prefijo de país (sin «+» ni «00»). España por defecto si son 9 cifras. */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^[6789]\d{8}$/.test(d)) d = `34${d}`;
  d = d.replace(/\D/g, "");
  return /^\d{6,15}$/.test(d) ? d : null;
}

const handle = (raw: string) => raw.trim().replace(/^https?:\/\/(www\.)?(instagram|tiktok)\.com\/@?/i, "").replace(/^@+/, "").replace(/\/.*$/, "");

/** URL https final del botón a partir de lo escrito (usuario, número o enlace). null = no vale. */
export function buildLinkUrl(kind: LinkKind, raw: string): string | null {
  const v = raw.trim();
  if (kind === "whatsapp") { const p = normalizePhone(v); return p ? `https://wa.me/${p}` : null; }
  if (kind === "instagram" || kind === "tiktok") {
    const h = handle(v);
    if (!/^[A-Za-z0-9._]{1,30}$/.test(h)) return null;
    return kind === "instagram" ? `https://www.instagram.com/${h}` : `https://www.tiktok.com/@${h}`;
  }
  if (!v && kind === "product") return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".")) return null;
    u.protocol = "https:";
    return u.toString().slice(0, 2000);
  } catch { return null; }
}

/** Mensaje ya escrito para pedir un producto por WhatsApp. */
export function productOrderMessage(label: string, priceCents: number | null): string {
  const price = priceCents != null ? ` (${formatEUR(priceCents).replace(/\s/g, " ")})` : "";
  return `Hola, quiero pedir «${label}»${price}. ¿Me dices cómo lo hacemos?`;
}

/** Enlace de WhatsApp con el mensaje del producto. */
export function productWhatsappUrl(phone: string, label: string, priceCents: number | null): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(productOrderMessage(label, priceCents))}`;
}

/** Máximo de botones por página. */
export const MAX_LINKS = 30;
