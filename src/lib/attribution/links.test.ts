import { describe, expect, it } from "vitest";
import { attributionLine, CODE_RE, conversionPct, destinationUrl, generateCode, normalizeDest, normalizeUrl, shortUrl, topSellers, trackingUrl } from "./links";

describe("enlaces de seguimiento", () => {
  it("códigos cortos, válidos y sin caracteres ambiguos", () => {
    for (let i = 0; i < 200; i++) {
      const c = generateCode();
      expect(c).toMatch(CODE_RE);
      expect(c).toHaveLength(7);
      expect(c).not.toMatch(/[01ilo]/);
    }
    expect(generateCode(6, (n) => new Uint8Array(n))).toBe("aaaaaa");
  });
  it("destinos: teléfono, usuario de Instagram o web pública", () => {
    expect(normalizeDest("whatsapp", "600 11 22 33")).toBe("34600112233");
    expect(normalizeDest("whatsapp", "hola")).toBeNull();
    expect(normalizeDest("instagram", "@mi.tienda")).toBe("mi.tienda");
    expect(normalizeDest("instagram", "https://instagram.com/mi_tienda/")).toBe("mi_tienda");
    expect(normalizeDest("url", "mitienda.com/coleccion")).toBe("https://mitienda.com/coleccion");
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("https://user:pass@x.com")).toBeNull();
    expect(normalizeUrl("localhost")).toBeNull();
  });
  it("redirección: WhatsApp con el código en el mensaje, Instagram y web con utm", () => {
    expect(destinationUrl("whatsapp", "34600112233", "abc2345")).toBe(`https://wa.me/34600112233?text=${encodeURIComponent("¡Hola! Vengo de tu publicación (ref. ABC2345) y me interesa.")}`);
    expect(destinationUrl("instagram", "mi.tienda", "abc2345")).toBe("https://ig.me/m/mi.tienda");
    expect(destinationUrl("url", "https://mitienda.com/a?b=1", "abc2345")).toBe("https://mitienda.com/a?b=1&utm_source=biburu&utm_content=abc2345");
    expect(destinationUrl("url", "https://mitienda.com/?utm_source=ig", "abc2345")).toBe("https://mitienda.com/?utm_source=ig");
    expect(destinationUrl("url", "ftp://x.com", "abc2345")).toBeNull();
    expect(destinationUrl("otro", "x", "abc2345")).toBeNull();
    expect(shortUrl(trackingUrl("https://biburu.app/", "abc2345"))).toBe("biburu.app/v/abc2345");
  });
});

describe("atribución", () => {
  it("la frase de la publicación", () => {
    expect(attributionLine({ orders: 3, cents: 8970 })).toMatch(/^Esta publicación trajo 3 pedidos y 89,70\s€$/);
    expect(attributionLine({ orders: 1, cents: 1500 })).toMatch(/trajo 1 pedido y 15,00\s€/);
    expect(attributionLine(null)).toBe("Esta publicación aún no tiene pedidos apuntados.");
  });
  it("«Lo que más vendió»: por importe y solo las que trajeron algo", () => {
    const posts = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    const top = topSellers(posts, { a: { orders: 1, cents: 5000 }, b: { orders: 4, cents: 9000 }, c: { orders: 2, cents: 5000 }, d: { orders: 0, cents: 0 } });
    expect(top.map((p) => p.id)).toEqual(["b", "c", "a"]);
    expect(topSellers(posts, {}, 5)).toEqual([]);
  });
  it("conversión de clics a pedidos", () => {
    expect(conversionPct(0, 0)).toBeNull();
    expect(conversionPct(40, 3)).toBe(7.5);
  });
});
