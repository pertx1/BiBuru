import { describe, expect, it } from "vitest";
import { deadStock, idleLabel, parseDeadWindow, suggestFor, unitCost, type IdleItem } from "./dead";

const i = (p: Partial<IdleItem>): IdleItem => ({
  key: "item|1", businessId: "b", group: "articulos", label: "Taza", quantity: 2, unitCostCents: null, productCostCents: null,
  enteredOn: "2026-01-01", lastOutOn: null, ...p,
});
const TODAY = "2026-12-15";

describe("stock parado", () => {
  it("cuenta desde la última salida o, si nunca salió, desde que entró", () => {
    const r = deadStock([
      i({ key: "a", lastOutOn: "2026-11-20" }),               // 25 días: no
      i({ key: "b", lastOutOn: "2026-10-01" }),               // 75 días
      i({ key: "c", enteredOn: "2026-12-01" }),               // entró hace 14 días: no
      i({ key: "d", enteredOn: "2026-09-01" }),               // nunca salió, 105 días
      i({ key: "e", quantity: 0, enteredOn: "2025-01-01" }),  // sin existencias: no
    ], TODAY, 60);
    expect(r.lines.map((l) => l.key).sort()).toEqual(["b", "d"]);
    expect(r.lines.find((l) => l.key === "d")).toMatchObject({ neverSold: true, idleDays: 105, since: "2026-09-01" });
    expect(r.lines.find((l) => l.key === "b")).toMatchObject({ neverSold: false, idleDays: 75 });
  });

  it("30 / 60 / 90 días: el límite cuenta", () => {
    const items = [i({ lastOutOn: "2026-11-15" })]; // 30 días justos
    expect(deadStock(items, TODAY, 30).lines).toHaveLength(1);
    expect(deadStock(items, TODAY, 60).lines).toHaveLength(0);
  });

  it("valor inmovilizado: coste propio, si no el del producto; sin coste no suma", () => {
    expect(unitCost({ unitCostCents: 350, productCostCents: 900 })).toBe(350);
    expect(unitCost({ unitCostCents: null, productCostCents: 900 })).toBe(900);
    expect(unitCost({ unitCostCents: null, productCostCents: 0 })).toBeNull();
    expect(unitCost({ unitCostCents: 0, productCostCents: 900 })).toBe(0);
    const r = deadStock([
      i({ key: "a", quantity: 3, unitCostCents: 450 }),
      i({ key: "b", quantity: 2, productCostCents: 1000 }),
      i({ key: "c", quantity: 7 }),
    ], TODAY, 30);
    expect(r.valueCents).toBe(3 * 450 + 2 * 1000);
    expect(r.units).toBe(12);
    expect(r.unpriced).toBe(1);
    expect(r.lines.map((l) => l.key)).toEqual(["b", "a", "c"]); // de más dinero a menos; sin coste al final
    expect(r.lines[2].valueCents).toBeNull();
  });

  it("sugerencias", () => {
    expect(suggestFor({ group: "articulos", quantity: 8, idleDays: 200, neverSold: true }).label).toBe("Haz un pack");
    expect(suggestFor({ group: "prendas", quantity: 2, idleDays: 130, neverSold: false }).label).toBe("Bájalo un 20 %");
    expect(suggestFor({ group: "articulos", quantity: 1, idleDays: 70, neverSold: true }).label).toBe("Sorteo");
    expect(suggestFor({ group: "articulos", quantity: 1, idleDays: 70, neverSold: false }).label).toBe("Súbelo otra vez a Vinted");
    expect(suggestFor({ group: "dtf", quantity: 9, idleDays: 70, neverSold: false }).label).toBe("Haz un pack");
    expect(suggestFor({ group: "dtf", quantity: 1, idleDays: 70, neverSold: false }).label).toBe("Sorteo");
  });

  it("periodo de la URL y texto", () => {
    expect(parseDeadWindow("90")).toBe(90);
    expect(parseDeadWindow("45")).toBe(60);
    expect(parseDeadWindow(undefined)).toBe(60);
    expect(idleLabel({ idleDays: 74, neverSold: false })).toBe("Última salida hace 74 días");
    expect(idleLabel({ idleDays: 74, neverSold: true })).toBe("Nunca ha salido · 74 días");
  });
});
