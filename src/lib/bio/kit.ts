/**
 * Página pública de bio y media kit: forma segura de lo que devuelve `bio_public(slug)` (jsonb). Puro, sin Zod.
 * Nunca se confía en el jsonb: todo pasa por aquí antes de pintarse.
 */
import { LINK_KINDS, type LinkKind } from "./slug";
import { NETWORKS, type Network } from "@/lib/marketplace/catalog";

export const BIO_THEMES = ["cristal", "noche", "cielo"] as const;
export type BioTheme = (typeof BIO_THEMES)[number];
export const BIO_THEME_LABEL: Record<BioTheme, string> = { cristal: "Cristal", noche: "Noche", cielo: "Cielo" };

export type PublicLink = { id: string; kind: LinkKind; label: string; url: string | null; priceCents: number | null; imageUrl: string | null };
export type KitAccount = { platform: Network; username: string | null; followers: number | null; reach30d: number | null; views30d: number | null; declared?: boolean };
export type KitTop = { platform: Network; thumbnailUrl: string | null; permalink: string | null; views: number | null; likes: number | null; interactions: number | null };
export type MediaKit = { accounts: KitAccount[]; top: KitTop[]; totalFollowers: number; reach30d: number | null };
export type PublicBio = {
  slug: string; displayName: string; bio: string | null; avatarUrl: string | null; theme: BioTheme; whatsapp: string | null;
  showContact: boolean; links: PublicLink[]; kit: MediaKit | null; updatedAt: string | null;
};

const str = (v: unknown, max = 2000): string | null => (typeof v === "string" && v.length > 0 ? v.slice(0, max) : null);
const https = (v: unknown): string | null => { const s = str(v); return s && s.startsWith("https://") ? s : null; };
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
const isNet = (v: unknown): v is Network => typeof v === "string" && (NETWORKS as readonly string[]).includes(v);

export function parseKit(raw: unknown): MediaKit | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const accounts: KitAccount[] = (Array.isArray(r.accounts) ? r.accounts : []).flatMap((a) => {
    const x = a as Record<string, unknown>;
    return isNet(x?.platform) ? [{ platform: x.platform, username: str(x.username, 60), followers: num(x.followers), reach30d: num(x.reach_30d), views30d: num(x.views_30d) }] : [];
  });
  // Seguidores declarados solo en las redes sin cuenta conectada.
  const declared = r.declared && typeof r.declared === "object" ? (r.declared as Record<string, unknown>) : {};
  for (const n of NETWORKS) {
    const v = num(declared[n]);
    if (v !== null && v > 0 && !accounts.some((a) => a.platform === n)) accounts.push({ platform: n, username: null, followers: v, reach30d: null, views30d: null, declared: true });
  }
  const top: KitTop[] = (Array.isArray(r.top) ? r.top : []).flatMap((t) => {
    const x = t as Record<string, unknown>;
    return isNet(x?.platform) ? [{ platform: x.platform, thumbnailUrl: https(x.thumbnail_url), permalink: https(x.permalink), views: num(x.views), likes: num(x.likes), interactions: num(x.interactions) }] : [];
  }).slice(0, 3);
  const totalFollowers = accounts.reduce((s, a) => s + (a.followers ?? 0), 0);
  const reaches = accounts.map((a) => a.reach30d).filter((v): v is number => v !== null);
  return { accounts, top, totalFollowers, reach30d: reaches.length ? reaches.reduce((s, v) => s + v, 0) : null };
}

export function parsePublicBio(raw: unknown): PublicBio | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const slug = str(r.slug, 30);
  const displayName = str(r.display_name, 60);
  if (!slug || !displayName) return null;
  const links: PublicLink[] = (Array.isArray(r.links) ? r.links : []).flatMap((l) => {
    const x = l as Record<string, unknown>;
    const kind = x?.kind;
    if (typeof x?.id !== "string" || typeof kind !== "string" || !(LINK_KINDS as readonly string[]).includes(kind)) return [];
    const label = str(x.label, 60);
    return label ? [{ id: x.id, kind: kind as LinkKind, label, url: https(x.url), priceCents: num(x.price_cents), imageUrl: https(x.image_url) }] : [];
  });
  const theme = (BIO_THEMES as readonly string[]).includes(r.theme as string) ? (r.theme as BioTheme) : "cristal";
  const whatsapp = typeof r.whatsapp === "string" && /^\d{6,15}$/.test(r.whatsapp) ? r.whatsapp : null;
  return {
    slug, displayName, bio: str(r.bio, 200), avatarUrl: https(r.avatar_url), theme, whatsapp, showContact: r.show_contact === true,
    links, kit: r.show_media_kit === true ? parseKit(r.kit) : null, updatedAt: str(r.updated_at, 40),
  };
}
