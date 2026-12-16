/**
 * «Pega el chat y Buru apunta el pedido»: esquema que se le pide a la IA, instrucciones y normalización de su respuesta
 * hacia el formulario de Nuevo pedido. Puro y SIN Zod (los tipos los usa el formulario de cliente); con tests.
 * Nunca guarda nada: el resultado rellena el formulario y la persona lo revisa y guarda.
 */
import { formatDecimal } from "@/lib/money";
import { normalizeText } from "@/lib/production/text";

export const PASTE_MAX_CHARS = 8000;

export type PasteCatalog = {
  products: { id: string; name: string; price_cents: number; cost_cents: number }[];
  /** Diseños del negocio (Producción), para reconocer «la de la Luna» como el diseño «Luna». */
  designs: string[];
  channels: string[];
};

export type PasteLine = { product_id: string | null; product_name: string; color: string; size: string; garment: string; quantity: string; unit_price: string; unit_cost: string };
export type PasteResult = {
  fields: { customer: string; channel: string; customer_phone: string; customer_instagram: string; customer_email: string; notes: string };
  lines: PasteLine[];
  /** El chat dice que ya ha pagado (se avisa; el cobro se marca tras guardar). */
  paid: boolean;
  /** Lo que conviene revisar (precio que falta, producto que no está en el catálogo…). */
  warnings: string[];
};

/** Esquema JSON de la respuesta (Gemini `responseJsonSchema`). */
export const pasteJsonSchema = {
  type: "object",
  properties: {
    customer: { type: "string", description: "Nombre del cliente tal como aparece (vacío si no se sabe)" },
    phone: { type: "string" }, instagram: { type: "string", description: "Usuario sin @" }, email: { type: "string" },
    channel: { type: "string", description: "WhatsApp, Instagram, Vinted, Wallapop, web… (vacío si no se sabe)" },
    address: { type: "string", description: "Dirección de envío completa, si la dan" },
    paid: { type: "boolean", description: "true solo si el cliente dice claramente que YA ha pagado" },
    notes: { type: "string", description: "Otros datos útiles en una frase (fecha de entrega, regalo…)" },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          product: { type: "string", description: "Nombre del producto; si encaja con el catálogo, EXACTAMENTE el del catálogo" },
          color: { type: "string" }, size: { type: "string", description: "Talla (S, M, L, XL, 38…)" },
          garment: { type: "string", enum: ["camiseta", "sudadera", "otro", ""] },
          quantity: { type: "integer" },
          unit_price_eur: { type: "number", description: "Precio por unidad en euros si se dice en el chat; 0 si no" },
        },
        required: ["product", "quantity"],
      },
    },
  },
  required: ["items"],
} as const;

export function pasteSystemPrompt(cat: PasteCatalog): string {
  return [
    "Eres el asistente de BiBuru. Te pegan una conversación de WhatsApp o Instagram entre una persona que vende y su cliente.",
    "Extrae el pedido que el cliente quiere: cliente, contacto, productos con color, talla y cantidad, precio si se dice, canal, dirección de envío y si dice que ya ha pagado.",
    "No inventes nada: lo que no aparezca, vacío. Si hay varios productos, una línea por producto y talla. Cantidad 1 si no se dice.",
    "Si un producto se parece a uno del catálogo, usa el nombre EXACTO del catálogo.",
    `Catálogo: ${cat.products.slice(0, 120).map((p) => p.name).join(" | ") || "(vacío)"}.`,
    cat.designs.length ? `Diseños: ${cat.designs.slice(0, 120).join(" | ")}.` : "",
    cat.channels.length ? `Canales que usa: ${cat.channels.slice(0, 12).join(", ")}.` : "",
    "Responde solo con el JSON pedido.",
  ].filter(Boolean).join("\n");
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Producto del catálogo por nombre: exacto, o el único que contiene / está contenido en lo dicho. */
export function matchProduct<P extends { name: string }>(name: string, products: P[]): P | null {
  const q = normalizeText(name);
  if (!q) return null;
  const exact = products.find((p) => normalizeText(p.name) === q);
  if (exact) return exact;
  const near = products.filter((p) => { const n = normalizeText(p.name); return n.length >= 3 && (q.includes(n) || n.includes(q)); });
  return near.length === 1 ? near[0] : null;
}

/** Respuesta de la IA (ya en JSON) → campos del formulario. Tolera respuestas incompletas o con tipos raros. */
export function normalizePaste(raw: unknown, cat: PasteCatalog): PasteResult {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const warnings: string[] = [];
  const items = Array.isArray(r.items) ? r.items.slice(0, 30) : [];
  const lines: PasteLine[] = items.flatMap((it): PasteLine[] => {
    const x = (it && typeof it === "object" ? it : {}) as Record<string, unknown>;
    const said = str(x.product, 80);
    if (!said) return [];
    const p = matchProduct(said, cat.products);
    const qty = Math.min(Math.max(Math.round(Number(x.quantity) || 1), 1), 999);
    const eur = Number(x.unit_price_eur);
    const priceCents = Number.isFinite(eur) && eur > 0 && eur < 100_000 ? Math.round(eur * 100) : p?.price_cents ?? null;
    if (!p) warnings.push(`«${said}» no está en tu catálogo.`);
    if (priceCents === null) warnings.push(`Falta el precio de «${p?.name ?? said}».`);
    const g = str(x.garment, 10);
    return [{
      product_id: p?.id ?? null, product_name: p?.name ?? said, color: str(x.color, 40), size: str(x.size, 20).toUpperCase().replace(/^TALLA\s+/, ""),
      garment: ["camiseta", "sudadera", "otro"].includes(g) ? g : "", quantity: String(qty),
      unit_price: priceCents === null ? "" : formatDecimal(priceCents), unit_cost: p ? formatDecimal(p.cost_cents) : "",
    }];
  });
  if (!lines.length) warnings.push("No he encontrado productos en la conversación: añádelos a mano.");
  // Canal: el que se dice, escrito como ya lo usa el negocio si coincide.
  const ch = str(r.channel, 60);
  const channel = cat.channels.find((c) => normalizeText(c) === normalizeText(ch)) ?? ch;
  const phone = str(r.phone, 20).replace(/[^\d+\s().-]/g, "");
  const ig = str(r.instagram, 31).replace(/^@/, "");
  const email = str(r.email, 254);
  const address = str(r.address, 400);
  const notes = [address && `Dirección: ${address}`, str(r.notes, 600)].filter(Boolean).join("\n");
  return {
    fields: {
      customer: str(r.customer, 120), channel, notes,
      customer_phone: /^\+?[\d\s().-]{6,20}$/.test(phone) ? phone : "",
      customer_instagram: /^[A-Za-z0-9._]{1,30}$/.test(ig) ? `@${ig}` : "",
      customer_email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "",
    },
    lines, paid: r.paid === true, warnings: [...new Set(warnings)].slice(0, 6),
  };
}

/** Texto pegado: se recortan espacios y se limita el largo (lo más reciente del chat suele ir al final). */
export function trimChat(text: string): string {
  const t = text.replace(/\r\n/g, "\n").trim();
  return t.length > PASTE_MAX_CHARS ? t.slice(-PASTE_MAX_CHARS) : t;
}
