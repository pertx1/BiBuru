import { OG_SIZE, ogImage } from "@/lib/landing/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Calculadora de precio de venta";

export default function Image() {
  return ogImage({ kicker: "Calculadora gratis", title: "¿A cuánto vendo?", line: "Tus costes y tu margen, con la comisión ya dentro." });
}
