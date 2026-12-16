import { ImageResponse } from "next/og";
import { loadCardAssets } from "@/lib/ruta/card-image";

/**
 * Imagen para compartir (Open Graph, 1200 × 630) de las páginas públicas que no tienen capturas: calculadoras, /tiendas y
 * /centros. Mismas letras y Buru que la tarjeta «Mis números» (TTF estáticos en assets/ruta: Satori no lee woff2 variables).
 */
export const OG_SIZE = { width: 1200, height: 630 };

export async function ogImage({ kicker, title, line }: { kicker: string; title: string; line: string }) {
  const assets = await loadCardAssets();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Funnel Sans", color: "#0a1a4a",
        background: "radial-gradient(60% 70% at 0% 0%, #d2e3ff, transparent 70%), radial-gradient(55% 80% at 100% 100%, #5cc8ff, transparent 70%), #bcd5ff" }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "64px 72px", width: 820 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Funnel Display", fontSize: 34 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Satori */}
            <img src={assets.buru} width={52} height={52} alt="" />biburu
          </div>
          <div style={{ display: "flex", marginTop: 48, alignSelf: "flex-start", padding: "8px 20px", borderRadius: 999, background: "rgba(255,255,255,0.6)", color: "#1546e0", fontSize: 26 }}>{kicker}</div>
          <div style={{ display: "flex", marginTop: 22, fontFamily: "Funnel Display", fontSize: 68, lineHeight: 1.02, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: "flex", marginTop: 24, fontSize: 30, lineHeight: 1.3, color: "#3d4d7a" }}>{line}</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori */}
        <img src={assets.buru} width={300} height={300} alt="" style={{ position: "absolute", right: 70, bottom: 90 }} />
      </div>
    ),
    { ...OG_SIZE, fonts: assets.fonts },
  );
}
