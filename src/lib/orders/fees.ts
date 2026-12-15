/**
 * Comisiones por canal de venta: lógica pura (cliente y servidor, sin Zod), con tests.
 * Es el mismo cálculo que `order_fee_for` en SQL (migración 20261216000002), que es quien guarda `orders.fee_cents`.
 */

export type FeeRule = { id?: string; channel: string; percent_bp: number; fixed_cents: number };

export const MAX_FEE_BP = 5000; // 50 %
export const MAX_FEE_FIXED_CENTS = 10000; // 100 €

const FROM = "ÁÀÄÂÃÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÑÇáàäâãéèëêíìïîóòöôõúùüûñç";
const TO = "AAAAAEEEEIIIIOOOOOUUUUNCaaaaaeeeeiiiiooooouuuunc";

/** Clave de canal: sin mayúsculas ni acentos; lo que no es letra o número cuenta como espacio. Igual que `fee_channel_key`. */
export function channelKey(channel: string | null | undefined): string | null {
  let s = "";
  for (const ch of channel ?? "") {
    const i = FROM.indexOf(ch);
    s += i >= 0 ? TO[i] : ch;
  }
  const k = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return k || null;
}

/** Regla que aplica a un canal: la cuyo canal aparece como palabras completas en el del pedido; la más larga gana. */
export function matchFeeRule<R extends FeeRule>(channel: string | null | undefined, rules: readonly R[]): R | null {
  const ck = channelKey(channel);
  if (!ck) return null;
  const hay = ` ${ck} `;
  let best: { rule: R; key: string } | null = null;
  for (const rule of rules) {
    const key = channelKey(rule.channel);
    if (!key || !hay.includes(` ${key} `)) continue;
    if (!best || key.length > best.key.length || (key.length === best.key.length && key < best.key)) best = { rule, key };
  }
  return best?.rule ?? null;
}

/** Comisión de un importe con una regla: porcentaje redondeado al céntimo (mitad hacia arriba) + fijo, sin pasar del total. */
export function feeFor(totalCents: number, rule: Pick<FeeRule, "percent_bp" | "fixed_cents"> | null): number {
  if (!rule || !(totalCents > 0)) return 0;
  const pct = Math.floor((totalCents * rule.percent_bp + 5000) / 10000);
  return Math.min(totalCents, pct + rule.fixed_cents);
}

/** Comisión de un pedido según las reglas de su negocio. */
export const feeForOrder = (totalCents: number, channel: string | null | undefined, rules: readonly FeeRule[]) =>
  feeFor(totalCents, matchFeeRule(channel, rules));

/** «2,1 % + 0,25 €», «0 %», «0,30 €». */
export function describeFee(rule: Pick<FeeRule, "percent_bp" | "fixed_cents">): string {
  const pct = `${(rule.percent_bp / 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} %`;
  const fixed = `${(rule.fixed_cents / 100).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
  if (rule.fixed_cents === 0) return pct;
  if (rule.percent_bp === 0) return fixed;
  return `${pct} + ${fixed}`;
}

/** Porcentaje escrito por una persona («2,1», «2.1 %», «0») → puntos básicos (0–50 %). null si no vale. */
export function parseFeePercent(raw: string): number | null {
  const t = raw.replace(/%/g, "").replace(",", ".").trim();
  if (t === "") return 0;
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(t)) return null;
  const bp = Math.round(Number(t) * 100);
  return bp <= MAX_FEE_BP ? bp : null;
}

/**
 * Sugerencias para empezar (valores orientativos a 12/2026: cada plataforma cambia sus tarifas, por países, planes y
 * métodos de pago). Se muestran editables y con aviso de revisarlas.
 */
export const FEE_SUGGESTIONS: readonly (FeeRule & { note: string })[] = [
  { channel: "Vinted", percent_bp: 0, fixed_cents: 0, note: "La protección la paga quien compra" },
  { channel: "Wallapop", percent_bp: 1000, fixed_cents: 0, note: "Depende de envío y tipo de cuenta" },
  { channel: "Shopify", percent_bp: 210, fixed_cents: 25, note: "Shopify Payments, plan Basic, tarjetas de la UE" },
  { channel: "Etsy", percent_bp: 1050, fixed_cents: 30, note: "6,5 % de venta + 4 % y 0,30 € de pago (más 0,20 $ por anuncio)" },
  { channel: "Tarjeta", percent_bp: 150, fixed_cents: 0, note: "TPV o datáfono: mira tu contrato" },
  { channel: "PayPal", percent_bp: 290, fixed_cents: 35, note: "Ventas de bienes y servicios" },
  { channel: "Bizum", percent_bp: 0, fixed_cents: 0, note: "Entre particulares no cobra" },
];
