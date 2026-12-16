/**
 * «Cumples los requisitos» / «Te falta…»: compara una oferta con los datos del creador. Puro, sin Zod (vale en cliente y servidor).
 * Seguidores: los de las cuentas conectadas (última foto de social_daily) mandan sobre los declarados en la ficha.
 */
import { NETWORK_LABEL, NETWORKS, type Network } from "./catalog";

export type Followers = Partial<Record<Network, number>>;

export type OfferRequirements = {
  networks: string[];
  min_followers: Record<string, unknown> | null;
  country: string | null;
  city: string | null;
  niches: string[];
  min_age: number;
};

export type CreatorFacts = {
  followers: Followers;
  /** Redes cuyos seguidores vienen de una cuenta conectada (más fiables). */
  synced: Network[];
  country: string | null;
  city: string | null;
  niches: string[];
  /** `profiles.age_range` (under_16, 16_17, 18_24, 25_34, 35_plus, undisclosed) o null. */
  ageRange: string | null;
};

export type RequirementCheck = { ok: boolean; missing: string[] };

/** Edad mínima que garantiza un tramo (null = no se sabe). */
export function minAgeOf(range: string | null): number | null {
  switch (range) {
    case "under_16": return 0;
    case "16_17": return 16;
    case "18_24": return 18;
    case "25_34": return 25;
    case "35_plus": return 35;
    default: return null;
  }
}

/** Seguidores mínimos de una oferta, solo con redes y números válidos. */
export function minFollowersOf(raw: Record<string, unknown> | null | undefined): Followers {
  const out: Followers = {};
  for (const n of NETWORKS) {
    const v = raw?.[n];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) out[n] = Math.floor(v);
  }
  return out;
}

/** Une seguidores conectados y declarados: lo conectado manda en su red. */
export function mergeFollowers(synced: Followers, declared: Record<string, unknown> | null | undefined): { followers: Followers; synced: Network[] } {
  const followers: Followers = {};
  const fromSync: Network[] = [];
  for (const n of NETWORKS) {
    if (typeof synced[n] === "number") { followers[n] = synced[n]; fromSync.push(n); continue; }
    const d = declared?.[n];
    if (typeof d === "number" && Number.isFinite(d) && d >= 0) followers[n] = Math.floor(d);
  }
  return { followers, synced: fromSync };
}

const norm = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase();

/** «12,5 mil», «1,2 M» o el número tal cual (es-ES). */
export function formatFollowers(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} M`;
  if (n >= 10_000) return `${(n / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 })} mil`;
  return n.toLocaleString("es-ES", { useGrouping: "always" } as Intl.NumberFormatOptions);
}

/**
 * Qué le falta al creador. Reglas:
 * - Redes: basta con UNA de las redes de la oferta que cumpla su mínimo (si no tiene mínimo, con tener la red).
 * - País/ciudad: sin distinguir mayúsculas ni acentos; si el creador no lo ha dicho, «Te falta: decir tu país».
 * - Nichos: al menos uno en común (si la oferta pide alguno).
 * - Edad: el tramo del creador tiene que garantizar la mínima; sin edad dicha, falta decirla.
 */
export function checkRequirements(offer: OfferRequirements, c: CreatorFacts): RequirementCheck {
  const missing: string[] = [];
  const mins = minFollowersOf(offer.min_followers);
  const nets = offer.networks.filter((n): n is Network => (NETWORKS as readonly string[]).includes(n));
  const fits = nets.some((n) => {
    const have = c.followers[n];
    return typeof have === "number" && have >= (mins[n] ?? 0);
  });
  if (nets.length && !fits) {
    const best = nets
      .map((n) => ({ n, need: mins[n] ?? 0, have: c.followers[n] }))
      .sort((a, b) => (a.need - (a.have ?? 0)) - (b.need - (b.have ?? 0)))[0];
    if (best.have === undefined) missing.push(best.need ? `${formatFollowers(best.need)} seguidores en ${NETWORK_LABEL[best.n]}` : `una cuenta de ${nets.map((n) => NETWORK_LABEL[n]).join(" o ")}`);
    else missing.push(`${formatFollowers(best.need - best.have)} seguidores más en ${NETWORK_LABEL[best.n]}`);
  }
  if (offer.country) {
    if (!c.country) missing.push("decir tu país");
    else if (norm(c.country) !== norm(offer.country)) missing.push(`estar en ${offer.country}`);
  }
  if (offer.city) {
    if (!c.city) missing.push("decir tu ciudad");
    else if (norm(c.city) !== norm(offer.city)) missing.push(`estar en ${offer.city}`);
  }
  if (offer.niches.length) {
    const mine = new Set(c.niches.map(norm));
    if (!offer.niches.some((n) => mine.has(norm(n)))) missing.push(`un nicho de ${offer.niches.slice(0, 3).join(", ")}`);
  }
  const age = minAgeOf(c.ageRange);
  if (age === null) missing.push("decir tu edad");
  else if (age < offer.min_age) missing.push(`tener ${offer.min_age} años o más`);
  return { ok: missing.length === 0, missing };
}

/** «Te falta 1.200 seguidores más en TikTok y decir tu ciudad». */
export function missingText(missing: string[]): string {
  if (!missing.length) return "";
  const list = missing.length === 1 ? missing[0] : `${missing.slice(0, -1).join(", ")} y ${missing[missing.length - 1]}`;
  return `Te falta ${list}`;
}
