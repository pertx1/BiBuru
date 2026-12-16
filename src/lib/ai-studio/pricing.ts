/**
 * Estudio IA · créditos, packs y margen (lógica pura con tests, sin Zod).
 *
 * Un crédito cubre `creditValueMicro` micro-euros de coste del proveedor (por defecto 0,01 €). Cada modelo cuesta
 * `ceil(coste en € / valor del crédito)` créditos por unidad (imagen, megapíxel o segundo), redondeando hacia arriba.
 * Cada pack da los créditos justos para que, tras el IVA (21 %), la comisión de Stripe (1,5 % + 0,25 €) y el coste del
 * proveedor, el beneficio neto por recarga quede entre `minProfitCents` y `maxProfitCents` (1–2 €), incluso si el proveedor
 * sube precios hasta el colchón (`bufferBp`). Todo configurable por el dueño (`studio_settings`).
 */
import { billedMegapixels, type Aspect, type StudioModel } from "./catalog";

export type StudioSettings = {
  /** € por $ × 1.000.000. */
  usdEurPpm: number;
  /** Micro-euros de coste del proveedor que cubre un crédito. */
  creditValueMicro: number;
  stripePercentBp: number;
  stripeFixedCents: number;
  vatBp: number;
  bufferBp: number;
  minProfitCents: number;
  maxProfitCents: number;
  /** Precios de los packs (con IVA), en céntimos. */
  packs: number[];
};

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  usdEurPpm: 950_000, creditValueMicro: 10_000, stripePercentBp: 150, stripeFixedCents: 25, vatBp: 2100,
  bufferBp: 500, minProfitCents: 100, maxProfitCents: 200, packs: [499, 999, 1999],
};

export function settingsFromRow(r: {
  usd_eur_ppm: number; credit_value_micro: number; stripe_percent_bp: number; stripe_fixed_cents: number; vat_bp: number;
  buffer_bp: number; min_profit_cents: number; max_profit_cents: number; packs: number[];
} | null): StudioSettings {
  if (!r) return DEFAULT_STUDIO_SETTINGS;
  return {
    usdEurPpm: r.usd_eur_ppm, creditValueMicro: r.credit_value_micro, stripePercentBp: r.stripe_percent_bp, stripeFixedCents: r.stripe_fixed_cents,
    vatBp: r.vat_bp, bufferBp: r.buffer_bp, minProfitCents: r.min_profit_cents, maxProfitCents: r.max_profit_cents,
    packs: [...new Set((r.packs ?? []).filter((p) => Number.isInteger(p) && p >= 100 && p <= 50_000))].sort((a, b) => a - b),
  };
}

// ------------------------------------------------------------------ coste de cada generación
/** Coste del proveedor por unidad en micro-euros (hacia arriba). */
export function unitCostEurMicro(m: Pick<StudioModel, "usdMicroPerUnit">, s: StudioSettings): number {
  return m.usdMicroPerUnit == null ? 0 : Math.ceil((m.usdMicroPerUnit * s.usdEurPpm) / 1_000_000);
}
/** Créditos por unidad: lo que fije el dueño o, si no, el coste en créditos hacia arriba (mínimo 1). */
export function creditsPerUnit(m: Pick<StudioModel, "usdMicroPerUnit" | "creditsPerUnit">, s: StudioSettings): number {
  if (m.creditsPerUnit && m.creditsPerUnit > 0) return m.creditsPerUnit;
  return Math.max(1, Math.ceil(unitCostEurMicro(m, s) / s.creditValueMicro));
}
/** Unidades que se cobran: 1 imagen, sus megapíxeles o los segundos de vídeo. */
export function billableUnits(m: StudioModel, aspect: Aspect, duration: number | null): number {
  if (m.unit === "second") return Math.max(1, duration ?? m.durations[0] ?? 5);
  if (m.unit === "megapixel") return billedMegapixels(m, aspect);
  return 1;
}

export type GenerationQuote = { credits: number; costUsdMicro: number; costEurMicro: number };
export function generationQuote(m: StudioModel, aspect: Aspect, duration: number | null, s: StudioSettings): GenerationQuote {
  const units = billableUnits(m, aspect, duration);
  const usd = (m.usdMicroPerUnit ?? 0) * units;
  return { credits: creditsPerUnit(m, s) * units, costUsdMicro: usd, costEurMicro: Math.ceil((usd * s.usdEurPpm) / 1_000_000) };
}

// ------------------------------------------------------------------ packs y margen
/** IVA contenido en un precio con IVA (céntimos, redondeado). */
export function vatCents(priceCents: number, s: Pick<StudioSettings, "vatBp">): number {
  return priceCents - Math.round((priceCents * 10_000) / (10_000 + s.vatBp));
}
/** Comisión de Stripe (porcentaje hacia arriba + fijo). */
export function stripeFeeCents(priceCents: number, s: Pick<StudioSettings, "stripePercentBp" | "stripeFixedCents">): number {
  return Math.ceil((priceCents * s.stripePercentBp) / 10_000) + s.stripeFixedCents;
}

export type PackQuote = {
  priceCents: number; credits: number; vatCents: number; feeCents: number;
  /** Lo que queda tras IVA y Stripe. */
  netCents: number;
  /** Coste del proveedor si se gastan todos los créditos a precio de hoy. */
  providerCents: number;
  /** Beneficio neto con los precios de hoy y con el proveedor subiendo hasta el colchón. */
  profitCents: number; worstProfitCents: number;
  /** € que paga la persona por crédito (para enseñar equivalencias honestas). */
  centsPerCredit: number;
};

export function packQuote(priceCents: number, s: StudioSettings): PackQuote {
  const vat = vatCents(priceCents, s);
  const fee = stripeFeeCents(priceCents, s);
  const net = priceCents - vat - fee;
  const centsPerCreditCost = s.creditValueMicro / 10_000; // coste de un crédito en céntimos
  // Con colchón: aunque el proveedor suba `bufferBp`, el beneficio sigue ≥ mínimo.
  const safe = Math.floor(((net - s.minProfitCents) * 10_000) / ((10_000 + s.bufferBp) * centsPerCreditCost));
  // Sin pasarse del máximo con los precios de hoy (si el colchón lo dejaría por encima, se dan más créditos).
  const fair = Math.ceil((net - s.maxProfitCents) / centsPerCreditCost);
  const credits = Math.max(0, Math.max(safe, fair));
  const provider = Math.ceil(credits * centsPerCreditCost);
  return {
    priceCents, credits, vatCents: vat, feeCents: fee, netCents: net, providerCents: provider,
    profitCents: net - provider, worstProfitCents: net - Math.ceil((provider * (10_000 + s.bufferBp)) / 10_000),
    centsPerCredit: credits > 0 ? priceCents / credits : 0,
  };
}
export const packQuotes = (s: StudioSettings) => s.packs.map((p) => packQuote(p, s)).filter((q) => q.credits > 0);

/** Equivalencia en € de unos créditos con el precio del pack de referencia (el del medio: ni el más caro ni el más barato). */
export function creditsToCents(credits: number, s: StudioSettings): number {
  const qs = packQuotes(s);
  if (!qs.length) return 0;
  const ref = qs[Math.floor((qs.length - 1) / 2)];
  return Math.round(credits * ref.centsPerCredit);
}

/** «0,35 €» con coma decimal y separador de miles (sin depender de Intl en el cliente). */
export function eurosText(cents: number): string {
  const sign = cents < 0 ? "−" : "";
  const abs = Math.abs(Math.round(cents));
  const euros = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${euros},${String(abs % 100).padStart(2, "0")} €`;
}
export const creditsText = (n: number) => `${n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ${n === 1 ? "crédito" : "créditos"}`;

// ------------------------------------------------------------------ regalos del plan y topes
/** Clave del regalo mensual del plan (una vez por mes y persona). */
export const monthlyGiftKey = (monthIso: string) => `plan:${monthIso.slice(0, 7)}`;

/** ¿Cabe esta generación en el tope global del mes? (micro-euros gastados + nueva ≤ tope en céntimos). */
export function withinGlobalCap(spentEurMicro: number, nextEurMicro: number, capCents: number | null): boolean {
  if (capCents == null) return true;
  return spentEurMicro + nextEurMicro <= capCents * 10_000;
}
