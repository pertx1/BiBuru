import { describe, expect, it } from "vitest";
import {
  chapterOf, chaptersFor, clampGoal, firstName, firstSteps, goalEquivalents, goalFor, inQuiet, letterDate, modulesFor, needsBusiness, progressOf,
  quietLength, shiftTime, sliderToValue, stepsFor, suggestKind, typeDigit, understood, valueToSlider,
} from "./plan";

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

  it("el compromiso va antes de crear todo y las pausas están en su sitio", () => {
    const all = stepsFor(["products"], goalFor(modulesFor("online_shop")));
    expect(all.indexOf("promise")).toBeLessThan(all.indexOf("build"));
    expect(all.indexOf("understand")).toBe(all.indexOf("statements") + 1);
    expect(all).toContain("pause2");
    const solo = stepsFor(["personal"], null);
    expect(solo).toContain("understand");
    expect(solo).toContain("pause2");
    expect(solo).not.toContain("pause");
  });

  it("capítulos: tres con perfil, dos sin él", () => {
    expect(chaptersFor(["products"]).map((c) => c.id)).toEqual(["you", "business", "day"]);
    expect(chaptersFor(["personal"]).map((c) => c.id)).toEqual(["you", "day"]);
    expect(chapterOf(["products"], "pause")).toBe(1);
    expect(chapterOf(["products"], "pause2")).toBe(2);
    expect(chapterOf(["personal"], "pause2")).toBe(1);
    expect(chapterOf(["products"], "name")).toBe(0);
  });

  it("«Ya te entiendo» devuelve los «Sí» como soluciones; sin ninguno, el uso", () => {
    expect(understood({ debts: true, money: false }, ["products"])).toEqual([{ said: "Se me olvida cobrar", fix: "Lista de quién te debe" }]);
    const fallback = understood({ money: false }, ["products", "content"]);
    expect(fallback).toHaveLength(2);
    expect(fallback[0].said).toBe("Vendo productos");
  });

  it("la meta en cifras de andar por casa", () => {
    expect(goalEquivalents(2400)).toEqual({ day: 80, week: 560, year: 28800, ordersPerDay: 3 });
    expect(goalEquivalents(100).ordersPerDay).toBe(1);
  });

  it("teclado de la meta", () => {
    expect(typeDigit(0, "2", 20000)).toBe(2);
    expect(typeDigit(24, "00", 20000)).toBe(2400);
    expect(typeDigit(2400, "del", 20000)).toBe(240);
    expect(typeDigit(20000, "5", 20000)).toBe(20000); // no pasa del máximo
    expect(typeDigit(12, "x", 20000)).toBe(12);
  });

  it("seguidores con red en el título", () => {
    const g = goalFor(["content", "goals"])!;
    expect(g.title(10000, "tiktok")).toBe("Llegar a 10.000 seguidores en TikTok");
    expect(g.title(10000)).toBe("Llegar a 10.000 seguidores");
  });

  it("horas de silencio y la carta", () => {
    expect(quietLength("22:00", "08:00")).toBe(10);
    expect(quietLength("23:30", "07:00")).toBe(7.5);
    expect(quietLength("00:00", "00:00")).toBe(0);
    expect(inQuiet("07:30", "22:00", "08:00")).toBe(true);
    expect(inQuiet("08:00", "22:00", "08:00")).toBe(false);
    expect(inQuiet("09:00", "09:00", "09:00")).toBe(false);
    expect(shiftTime("23:45", 30)).toBe("00:15");
    expect(shiftTime("00:00", -30)).toBe("23:30");
    expect(letterDate("2026-11-30")).toBe("2027-02-28");
  });
});
