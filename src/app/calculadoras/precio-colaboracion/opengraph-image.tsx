import { OG_SIZE, ogImage } from "@/lib/landing/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Calculadora del precio de una colaboración";

export default function Image() {
  return ogImage({ kicker: "Calculadora orientativa", title: "¿Cuánto cobro por una colaboración?", line: "Publicación o UGC, con la fórmula y sus fuentes." });
}
