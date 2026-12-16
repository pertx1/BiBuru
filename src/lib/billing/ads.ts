/** Elegir un anuncio propio para una pantalla. Puro (con tests): por peso, solo los vigentes y de esa pantalla. */

export type AdPlacement = "home" | "orders" | "redes";
export const AD_PLACEMENTS: { id: AdPlacement; label: string }[] = [
  { id: "home", label: "Inicio" },
  { id: "orders", label: "Pedidos" },
  { id: "redes", label: "Redes" },
];

export type HouseAd = {
  id: string; title: string; body: string | null; image_url: string | null; link_url: string; cta: string | null;
  placements: string[]; weight: number; starts_at: string | null; ends_at: string | null; active: boolean;
};

export function adLive(ad: HouseAd, now: Date): boolean {
  const t = now.getTime();
  return ad.active && (!ad.starts_at || new Date(ad.starts_at).getTime() <= t) && (!ad.ends_at || new Date(ad.ends_at).getTime() > t);
}

/** `rand` en [0, 1). null = ninguno para esta pantalla. */
export function pickAd(ads: HouseAd[], placement: AdPlacement, now: Date, rand: number): HouseAd | null {
  const pool = ads.filter((a) => adLive(a, now) && a.placements.includes(placement) && a.weight > 0);
  const total = pool.reduce((s, a) => s + a.weight, 0);
  if (!total) return null;
  let x = Math.min(Math.max(rand, 0), 0.999999) * total;
  for (const a of pool) {
    if (x < a.weight) return a;
    x -= a.weight;
  }
  return pool[pool.length - 1];
}

/** Enlace externo o interno (un anuncio puede llevar a /planes). */
export const isExternal = (url: string) => /^https:\/\//.test(url);
