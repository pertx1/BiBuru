import { OG_SIZE, ogImage } from "@/lib/landing/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Calculadora de beneficio por venta";

export default function Image() {
  return ogImage({ kicker: "Calculadora gratis", title: "¿Cuánto ganas de verdad por cada venta?", line: "Con la comisión de cada canal, envío y anuncios." });
}
