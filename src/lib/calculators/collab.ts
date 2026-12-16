/**
 * «¿Cuánto cobro por una publicación o un UGC?»: rango ORIENTATIVO con una fórmula a la vista. Puro y sin Zod, con tests.
 *
 * Referencias públicas (citadas en la propia página, /calculadoras/precio-colaboracion):
 * - Publicación: la referencia de «100 $ por cada 10.000 seguidores» y los rangos por tamaño y red de Hootsuite
 *   («Influencer rates», 16/03/2026).
 * - UGC (vídeo para la marca, sin publicarlo en tu cuenta): el precio no depende de los seguidores; rangos por experiencia
 *   que recoge Billo (27/11/2026, citando la guía de tarifas 2026 de Freelance Nation).
 * - Derechos de uso: porcentajes sobre la tarifa base de los «2026 usage rights benchmarks» de Gigapay, citados por Billo
 *   (30 días y compra total); el de 12 meses lo da Billo en la misma tabla sin citar fuente.
 * Las referencias están en dólares; se usan como euros (1 $ ≈ 1 €) para no dar falsa precisión.
 * Lo que es NUESTRO (y la página lo dice): el 3 % de interacción de referencia, los multiplicadores por formato y el ±25 %.
 */

export type Network = "instagram" | "tiktok" | "youtube";
export type CollabFormat = "story" | "post" | "reel" | "youtube" | "ugc";
export type UsageRights = "none" | "ads30" | "year" | "forever";
export type UgcLevel = "starter" | "standard" | "pro";

export const NETWORKS: { id: Network; label: string }[] = [
  { id: "instagram", label: "Instagram" }, { id: "tiktok", label: "TikTok" }, { id: "youtube", label: "YouTube" },
];
export const FORMATS: { id: CollabFormat; label: string; factor: number; hint: string }[] = [
  { id: "story", label: "Historia", factor: 0.5, hint: "Dura 24 h: la mitad de una publicación" },
  { id: "post", label: "Foto o carrusel", factor: 1, hint: "La referencia" },
  { id: "reel", label: "Reel o vídeo corto", factor: 1.3, hint: "Más trabajo de grabar y editar" },
  { id: "youtube", label: "Vídeo de YouTube", factor: 2, hint: "Vídeo largo o mención dentro de uno" },
  { id: "ugc", label: "UGC (vídeo para la marca)", factor: 1, hint: "No se publica en tu cuenta: no cuentan los seguidores" },
];
/** Derechos de uso: % extra sobre la tarifa base (rango bajo–alto). */
export const USAGE: { id: UsageRights; label: string; lowBp: number; highBp: number }[] = [
  { id: "none", label: "Sin derechos de uso (solo orgánico)", lowBp: 0, highBp: 0 },
  { id: "ads30", label: "Anuncios durante 30 días", lowBp: 1500, highBp: 3000 },
  { id: "year", label: "Uso durante 12 meses", lowBp: 7000, highBp: 10000 },
  { id: "forever", label: "Para siempre (compra total)", lowBp: 15000, highBp: 30000 },
];
/** UGC: rango por vídeo según experiencia (céntimos). */
export const UGC_LEVELS: { id: UgcLevel; label: string; low: number; high: number }[] = [
  { id: "starter", label: "Empiezo (portfolio)", low: 7500, high: 15000 },
  { id: "standard", label: "Ya he hecho varios", low: 20000, high: 40000 },
  { id: "pro", label: "Con resultados en anuncios", low: 50000, high: 120000 },
];
/** Rangos por tamaño de cuenta y red (Hootsuite), para comparar: [mín, máx] en céntimos; máx null = «y más». */
export const TIERS: { id: string; label: string; min: number; max: number | null; ranges: Record<Network, [number, number | null]> }[] = [
  { id: "nano", label: "Nano (1.000–10.000)", min: 1000, max: 10000, ranges: { instagram: [2000, 20000], tiktok: [2000, 50000], youtube: [10000, 50000] } },
  { id: "micro", label: "Micro (10.000–50.000)", min: 10000, max: 50000, ranges: { instagram: [20000, 200000], tiktok: [50000, 200000], youtube: [50000, 500000] } },
  { id: "mid", label: "Media (50.000–500.000)", min: 50000, max: 500000, ranges: { instagram: [200000, 500000], tiktok: [200000, 500000], youtube: [500000, 1500000] } },
  { id: "macro", label: "Macro (500.000–1M)", min: 500000, max: 1000000, ranges: { instagram: [500000, 1500000], tiktok: [500000, 2000000], youtube: [1500000, 2500000] } },
  { id: "mega", label: "Mega (más de 1M)", min: 1000000, max: null, ranges: { instagram: [1500000, 5000000], tiktok: [2000000, null], youtube: [2500000, null] } },
];

/** 100 € por cada 10.000 seguidores = 1 céntimo por seguidor. */
export const CENTS_PER_FOLLOWER = 1;
/** Interacción «normal» de referencia (3 %). Nuestra: más interacción sube la tarifa, menos la baja. */
export const REFERENCE_ER_BP = 300;
export const ER_MIN_FACTOR = 0.5;
export const ER_MAX_FACTOR = 2;
/** ± alrededor del centro para dar un rango (nuestro). */
export const SPREAD = 0.25;
/** Por debajo de esto no se cobra una publicación (el mínimo del rango nano de Hootsuite: 20 $). */
export const FLOOR_CENTS = 2000;

export type CollabInput = { network: Network; format: CollabFormat; followers: number; engagementBp: number; usage: UsageRights; ugcLevel: UgcLevel };
export type CollabStep = { label: string; value: string };
export type CollabResult = {
  lowCents: number; highCents: number;
  /** Pasos de la cuenta, para enseñarla tal cual. */
  steps: CollabStep[];
  tier: (typeof TIERS)[number] | null;
  /** Avisos (sin seguidores, interacción rara…). */
  notes: string[];
};

const round100 = (c: number) => Math.max(0, Math.round(c / 100) * 100); // al euro
const eur = (c: number) => `${(c / 100).toLocaleString("es-ES", { maximumFractionDigits: 0, useGrouping: true })} €`;
const fx = (n: number) => `×${n.toLocaleString("es-ES", { maximumFractionDigits: 2 })}`;

export function tierFor(followers: number) {
  return TIERS.find((t) => followers >= t.min && (t.max === null || followers < t.max)) ?? null;
}
export const engagementFactor = (bp: number) => (bp <= 0 ? 1 : Math.min(ER_MAX_FACTOR, Math.max(ER_MIN_FACTOR, bp / REFERENCE_ER_BP)));

export function collabRange(i: CollabInput): CollabResult {
  const usage = USAGE.find((u) => u.id === i.usage) ?? USAGE[0];
  const steps: CollabStep[] = [];
  const notes: string[] = [];
  let low: number, high: number;
  if (i.format === "ugc") {
    const lvl = UGC_LEVELS.find((l) => l.id === i.ugcLevel) ?? UGC_LEVELS[1];
    low = lvl.low; high = lvl.high;
    steps.push({ label: `Vídeo UGC · ${lvl.label.toLowerCase()}`, value: `${eur(low)} – ${eur(high)}` });
  } else {
    const fmt = FORMATS.find((f) => f.id === i.format) ?? FORMATS[1];
    const base = i.followers * CENTS_PER_FOLLOWER;
    const ef = engagementFactor(i.engagementBp);
    const center = Math.max(FLOOR_CENTS, base * ef * fmt.factor);
    steps.push({ label: `Base: ${i.followers.toLocaleString("es-ES")} seguidores × 100 € / 10.000`, value: eur(base) });
    steps.push({ label: i.engagementBp > 0 ? `Interacción ${(i.engagementBp / 100).toLocaleString("es-ES")} % frente al 3 % de referencia` : "Interacción sin indicar: no se ajusta", value: fx(ef) });
    steps.push({ label: `Formato: ${fmt.label.toLowerCase()}`, value: fx(fmt.factor) });
    if (base * ef * fmt.factor < FLOOR_CENTS) steps.push({ label: "Mínimo por publicación", value: eur(FLOOR_CENTS) });
    low = center * (1 - SPREAD); high = center * (1 + SPREAD);
    steps.push({ label: "Rango (±25 %)", value: `${eur(low)} – ${eur(high)}` });
    if (i.followers < 1000) notes.push("Con menos de 1.000 seguidores muchas marcas pagan en producto: el UGC suele encajar mejor.");
    if (i.engagementBp > 2000) notes.push("Una interacción por encima del 20 % es rara: revisa que la calculas bien (interacciones ÷ seguidores × 100).");
  }
  if (usage.highBp > 0) {
    steps.push({ label: `Derechos: ${usage.label.toLowerCase()} (+${usage.lowBp / 100}–${usage.highBp / 100} %)`, value: `+${eur((low * usage.lowBp) / 10000)} – ${eur((high * usage.highBp) / 10000)}` });
    low += (low * usage.lowBp) / 10000; high += (high * usage.highBp) / 10000;
  }
  const lowCents = round100(low), highCents = Math.max(round100(high), round100(low));
  return { lowCents, highCents, steps, tier: i.format === "ugc" ? null : tierFor(i.followers), notes };
}
