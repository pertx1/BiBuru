import { ImageResponse } from "next/og";
import { loadPublicBio } from "@/lib/bio/service";
import { normalizeSlug } from "@/lib/bio/slug";
import { formatFollowers } from "@/lib/marketplace/requirements";
import { loadCardAssets } from "@/lib/ruta/card-image";

/** Imagen para compartir cada página de bio: nombre, @usuario, bio y (si hay media kit) seguidores. Sin fotos de terceros. */
export const runtime = "nodejs";
export const alt = "Página de link in bio en BiBuru";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const slug = normalizeSlug((await params).slug);
  const [v, assets] = await Promise.all([loadPublicBio(slug), loadCardAssets()]);
  const active = !!v?.active;
  const name = active ? v!.bio.displayName : "BiBuru";
  const sub = active ? `@${v!.bio.slug}` : "Gana dinero en redes, aunque empieces hoy";
  const bio = active ? v!.bio.bio : null;
  const followers = active && v!.bio.kit && v!.bio.kit.totalFollowers > 0 ? formatFollowers(v!.bio.kit.totalFollowers) : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "linear-gradient(160deg, #1f57fc 0%, #0f2fa8 100%)", color: "#ffffff", fontFamily: "Funnel Sans" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: "Funnel Display", fontSize: 40 }}>
          <img src={assets.buru} width={72} height={72} alt="" />biburu
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Funnel Display", fontSize: 92, lineHeight: 1, letterSpacing: -2 }}>{name}</div>
          <div style={{ marginTop: 16, fontSize: 40, color: "#d6e2ff" }}>{sub}</div>
          {bio && <div style={{ marginTop: 20, fontSize: 32, maxWidth: 950, color: "#eef3ff" }}>{bio.slice(0, 120)}</div>}
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#d6e2ff" }}>{followers ? `${followers} seguidores` : "Enlaces, productos y contacto"}</div>
      </div>
    ),
    { ...size, fonts: assets.fonts },
  );
}
