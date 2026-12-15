import { describe, expect, it } from "vitest";
import { firstName, greetingActions, greetingMood, greetingPieces, monthForecast, monthProgress, ringPct, salutation, type GreetingFacts } from "./greeting";

const eur = (c: number) => `${(c / 100).toLocaleString("es-ES")} €`;
const none: GreetingFacts = { toMake: 0, oldestToMake: null, tasks: 0, firstTask: null, dueCents: 0, topDebtor: null, nextPost: null, ordersHref: "/negocios" };

describe("Buru saluda", () => {
  it("saludo según la hora de pared", () => {
    expect(salutation("05:59")).toBe("Buenas noches");
    expect(salutation("06:00")).toBe("Buenos días");
    expect(salutation("14:00")).toBe("Buenas tardes");
    expect(salutation("21:30")).toBe("Buenas noches");
  });
  it("primer nombre", () => {
    expect(firstName(" Oier  Etxeberria ")).toBe("Oier");
    expect(firstName(null)).toBe("");
  });
  it("bocadillo con cifras resaltadas y unión con «y»", () => {
    const p = greetingPieces({ toMake: 4, tasks: 2, dueCents: 9000 }, eur);
    expect(p.map((x) => x.text).join("")).toBe("Hoy tienes 4 pedidos sin hacer, 2 tareas y 90 € por cobrar.");
    expect(p.filter((x) => x.strong).map((x) => x.text)).toEqual(["4 pedidos", "2 tareas", "90 €"]);
    expect(greetingPieces({ toMake: 1, tasks: 0, dueCents: 0 }, eur).map((x) => x.text).join("")).toBe("Hoy tienes 1 pedido sin hacer.");
    expect(greetingPieces({ toMake: 0, tasks: 0, dueCents: 0 }, eur)[0].text).toMatch(/al día/);
  });
  it("acciones por urgencia, como mucho tres", () => {
    const a = greetingActions({
      ...none, toMake: 4, oldestToMake: "2026-12-12", tasks: 3, firstTask: { id: "t1", title: "Llamar a la imprenta" },
      dueCents: 4500, topDebtor: { customer: "Mikel", dueCents: 4500, days: 12, href: "/x" }, nextPost: { id: "p", title: "Reel", when: "hoy 18:00" },
    }, "2026-12-15", eur);
    expect(a.map((x) => x.kind)).toEqual(["orders", "debt", "task"]);
    expect(a[0]).toMatchObject({ title: "Hacer 4 pedidos", sub: "El más antiguo es de hace 3 días", value: "4" });
    expect(a[1]).toMatchObject({ title: "Cobrar a Mikel", value: "45 €", tone: "bad" });
    expect(a[2].sub).toBe("Y 2 tareas más para hoy");
    expect(greetingActions(none, "2026-12-15", eur)).toEqual([]);
  });
  it("Buru duerme en silencio y se sorprende con pedidos nuevos", () => {
    expect(greetingMood({ quiet: true, newOrdersToday: 3 })).toBe("sleep");
    expect(greetingMood({ quiet: false, newOrdersToday: 1 })).toBe("surprise");
    expect(greetingMood({ quiet: false, newOrdersToday: 0 })).toBe("breathe");
  });
});

describe("anillo del beneficio", () => {
  it("días del mes", () => {
    expect(monthProgress("2026-12-14")).toEqual({ day: 14, days: 31, left: 17 });
    expect(monthProgress("2028-02-10").days).toBe(29);
  });
  it("previsión lineal, redondeada a euros; sin muestra los dos primeros días", () => {
    expect(monthForecast(148_600, "2026-12-14")).toBe(329_000);
    expect(monthForecast(10_000, "2026-12-02")).toBeNull();
    expect(monthForecast(-3_000, "2026-12-10")).toBe(-9_300);
  });
  it("porcentaje acotado", () => {
    expect(ringPct(1486, 2000)).toBeCloseTo(74.3);
    expect(ringPct(3000, 2000)).toBe(100);
    expect(ringPct(-5, 2000)).toBe(0);
    expect(ringPct(5, 0)).toBe(0);
  });
});
