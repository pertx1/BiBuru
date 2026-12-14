import { describe, expect, it } from "vitest";
import { clampGoal, firstName, firstSteps, goalFor, modulesFor, needsBusiness, progressOf, sliderToValue, stepsFor, suggestKind, valueToSlider } from "./plan";

describe("onboarding · propuesta", () => {
  it("solo organizarse no crea perfil", () => {
    expect(needsBusiness(["personal"])).toBe(false);
    expect(needsBusiness([])).toBe(false);
    expect(needsBusiness(["personal", "content"])).toBe(true);
  });

  it("propone el tipo según el uso", () => {
    expect(suggestKind(["products", "content"])).toBe("online_shop");
    expect(suggestKind(["content"])).toBe("creator");
    expect(suggestKind(["services"])).toBe("services");
    expect(suggestKind(["clients", "products"])).toBe("agency");
    expect(suggestKind(["personal"])).toBeNull();
  });

  it("producción solo para el dueño", () => {
    expect(modulesFor("custom_apparel")).not.toContain("production");
    expect(modulesFor("custom_apparel", { allowProduction: true })).toContain("production");
    expect(modulesFor(null)).toEqual(["sales", "expenses", "goals"]);
  });

  it("la meta depende de los módulos", () => {
    expect(goalFor(["sales", "goals"])?.type).toBe("revenue");
    expect(goalFor(["content", "social", "goals"])?.type).toBe("followers");
    expect(goalFor(["sales"])).toBeNull();
    expect(goalFor(["sales", "goals"])?.title(2500)).toBe("Facturar 2.500 € al mes");
  });

  it("el deslizador va y vuelve dentro del rango", () => {
    const g = goalFor(["sales", "goals"])!;
    expect(sliderToValue(g, 0)).toBe(100);
    expect(sliderToValue(g, 1)).toBe(20000);
    expect(clampGoal(g, 1234)).toBe(1200);
    expect(sliderToValue(g, valueToSlider(g, 3000))).toBe(3000);
  });

  it("primeros pasos: entre 1 y 5, sin repetir, según lo elegido", () => {
    const s = firstSteps({ useCases: ["products"], statements: { debts: true, money: true }, business: { name: "A", kind: "online_shop", color: "#1951fc", modules: modulesFor("online_shop") } });
    expect(s.length).toBeLessThanOrEqual(5);
    expect(new Set(s).size).toBe(s.length);
    expect(s.some((t) => t.includes("deban"))).toBe(true);
    const p = firstSteps({ useCases: ["personal"], statements: {}, business: null });
    expect(p.some((t) => t.includes("mañana"))).toBe(true);
  });

  it("pasos y progreso", () => {
    const all = stepsFor(["products"], goalFor(modulesFor("online_shop")));
    expect(all).toContain("goal");
    const solo = stepsFor(["personal"], null);
    expect(solo).not.toContain("business");
    expect(solo).not.toContain("goal");
    expect(progressOf(all, "intro")).toBe(0);
    expect(progressOf(all, "done")).toBe(1);
    expect(firstName("  Oier González ")).toBe("Oier");
  });
});
