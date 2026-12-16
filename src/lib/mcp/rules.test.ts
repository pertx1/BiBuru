import { describe, expect, it } from "vitest";
import { docPath, matchArticle, parseDocId, parseNetworks, parseOrderStatus, stepIndex } from "./rules";

describe("reglas del conector", () => {
  const list = [
    { key: "tshirt|Negra|M", label: "Camiseta negra M", quantity: 4 },
    { key: "tshirt|Negra|L", label: "Camiseta negra L", quantity: 1 },
    { key: "item|1", label: "Bolsas", quantity: 10 },
  ];
  it("artículo: exacto, por palabras, varios o ninguno", () => {
    expect(matchArticle("bolsas", list)).toEqual({ hit: list[2] });
    expect(matchArticle("camiseta negra m", list)).toEqual({ hit: list[0] });
    expect(matchArticle("negra L", list)).toEqual({ hit: list[1] });
    expect(matchArticle("camiseta negra", list)).toMatchObject({ many: [list[0], list[1]] });
    expect(matchArticle("sudadera", list)).toEqual({ none: true });
  });
  it("estado del pedido en palabras", () => {
    expect(parseOrderStatus("enviado")).toBe("enviado");
    expect(parseOrderStatus("Lo he mandado")).toBe("enviado");
    expect(parseOrderStatus("en paquete")).toBe("en_paquete");
    expect(parseOrderStatus("sin_hacer")).toBe("sin_hacer");
    expect(parseOrderStatus("cancelar")).toBe("cancelado");
    expect(parseOrderStatus("???")).toBeNull();
  });
  it("redes", () => {
    expect(parseNetworks(["Instagram"])).toEqual(["instagram"]);
    expect(parseNetworks(["las dos"])).toEqual(["instagram", "tiktok"]);
    expect(parseNetworks(["TikTok", "ig"])).toEqual(["tiktok", "instagram"]);
    expect(parseNetworks(["twitter"])).toEqual([]);
  });
  it("pasos desde 1", () => {
    expect(stepIndex(1, 3)).toBe(0);
    expect(stepIndex(4, 3)).toBeNull();
  });
  it("ids de search/fetch", () => {
    const id = "33333333-3333-4333-8333-333333333333";
    expect(parseDocId(`note:${id}`)).toEqual({ kind: "note", id });
    expect(parseDocId(`event:${id}`)).toBeNull();
    expect(parseDocId("note:1")).toBeNull();
    expect(docPath("order", id, "b")).toBe(`/negocios/b/pedidos?abrir=${id}`);
  });
});
