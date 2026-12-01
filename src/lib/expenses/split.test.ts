import { describe, expect, it } from "vitest";
import { equalSplit, formatPercent, parsePercent, splitError, splitShares } from "./split";

describe("reparto de gastos", () => {
  it("a partes iguales sin céntimos raros: 90 € entre 3 = 30 + 30 + 30", () => {
    expect(splitShares(9000, [{ business_id: "a", percent_bp: 3334 }, { business_id: "b", percent_bp: 3333 }, { business_id: "c", percent_bp: 3333 }]).map((x) => x.amount_cents)).toEqual([3000, 3000, 3000]);
  });
  it("partes exactas: los céntimos que sobran, a las de mayor decimal (igual que en la base de datos)", () => {
    expect(splitShares(10000, [{ business_id: "a", percent_bp: 3333 }, { business_id: "b", percent_bp: 3333 }, { business_id: "c", percent_bp: 3334 }]).map((x) => x.amount_cents)).toEqual([3333, 3333, 3334]);
    expect(splitShares(999, [{ business_id: "a", percent_bp: 5000 }, { business_id: "b", percent_bp: 2500 }]).map((x) => x.amount_cents)).toEqual([666, 333]);
    const r = splitShares(1001, [{ business_id: "b", percent_bp: 5000 }, { business_id: "a", percent_bp: 5000 }]);
    expect(r.find((x) => x.business_id === "a")?.amount_cents).toBe(501);
  });
  it("a partes iguales suma 100 %", () => {
    expect(equalSplit(3)).toEqual([3334, 3333, 3333]);
    expect(equalSplit(4)).toEqual([2500, 2500, 2500, 2500]);
    expect(equalSplit(7).reduce((s, x) => s + x, 0)).toBe(10000);
  });
  it("porcentajes escritos a mano", () => {
    expect(parsePercent("33,33")).toBe(3333);
    expect(parsePercent("50 %")).toBe(5000);
    expect(parsePercent("100")).toBe(10000);
    expect(parsePercent("0")).toBeNull();
    expect(parsePercent("120")).toBeNull();
    expect(parsePercent("abc")).toBeNull();
    expect(formatPercent(3333)).toBe("33,33 %");
  });
  it("errores del reparto", () => {
    expect(splitError([])).toBeNull();
    expect(splitError([{ business_id: "a", percent_bp: 10000 }])).toMatch(/dos negocios/);
    expect(splitError([{ business_id: "a", percent_bp: 5000 }, { business_id: "a", percent_bp: 5000 }])).toMatch(/repetido/);
    expect(splitError([{ business_id: "a", percent_bp: 5000 }, { business_id: "b", percent_bp: 4000 }])).toMatch(/90 %/);
    expect(splitError([{ business_id: "a", percent_bp: 6000 }, { business_id: "b", percent_bp: 4000 }])).toBeNull();
  });
});
