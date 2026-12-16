import { OG_SIZE, ogImage } from "@/lib/landing/og-image";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "BiBuru para tiendas online";

export default function Image() {
  return ogImage({ kicker: "Para tiendas online", title: "Tu tienda, tus redes y tu dinero en un sitio.", line: "Importa pedidos de Shopify y mira tu beneficio real." });
}
