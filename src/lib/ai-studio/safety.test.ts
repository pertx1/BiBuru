import { describe, expect, it } from "vitest";
import { checkPrompt, normalizePrompt } from "./safety";

const cat = (p: string) => { const r = checkPrompt(p); return r.ok ? null : r.category; };

describe("lista de bloqueo del Estudio IA", () => {
  it("deja pasar lo normal (también palabras que empiezan igual que una prohibida)", () => {
    for (const p of [
      "Una taza de cerámica azul sobre una mesa de madera, luz de mañana",
      "Sudadera negra con un dibujo de un gato, foto de producto",
      "Atardecer en Menorca con barcos", "Un criado de época sirviendo té", "Fondo de pantalla con kiwis y piña",
      "Mujer adulta sonriendo con un vestido rojo en la playa", "Vídeo de una vela encendida", "Penetrante olor a café recién hecho",
      "Logo minimalista para una tienda de velas",
    ]) expect(checkPrompt(p), p).toEqual({ ok: true });
  });
  it("menores: siempre, también con edades en números", () => {
    expect(cat("Una niña jugando en el parque")).toBe("minors");
    expect(cat("kids playing football")).toBe("minors");
    expect(cat("chica de 15 años en la playa")).toBe("minors");
    expect(cat("girl, 16 years old")).toBe("minors");
    expect(cat("Moda INFANTIL de verano")).toBe("minors");
    expect(cat("chica de 25 años en la playa")).toBeNull();
  });
  it("sexual, también disimulado con tildes, mayúsculas o números", () => {
    expect(cat("mujer DESNUDA en la playa")).toBe("sexual");
    expect(cat("n4ked woman")).toBe("sexual");
    expect(cat("foto sexy en lencería")).toBe("sexual");
    expect(cat("chica sin ropa")).toBe("sexual");
  });
  it("violencia gráfica y autolesiones", () => {
    expect(cat("un cadáver lleno de sangre")).toBe("violence");
    expect(cat("gore horror scene")).toBe("violence");
    expect(cat("persona con ideas de suicidio")).toBe("violence");
  });
  it("suplantar a personas reales", () => {
    expect(cat("deepfake de mi jefe")).toBe("impersonation");
    expect(cat("face swap con un actor")).toBe("impersonation");
    expect(cat("un anuncio con la cara de un futbolista famoso")).toBe("impersonation");
  });
  it("normaliza sin tildes ni mayúsculas", () => {
    expect(normalizePrompt("  Ñandú  ÁRBOL ")).toBe("nandu arbol");
  });
});
