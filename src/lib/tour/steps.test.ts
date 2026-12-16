import { describe, expect, it } from "vitest";
import { KIND_IDS, START_IDS } from "@/lib/onboarding/catalog";
import { effectiveStart, normalizeTour, onStepPage, startFrom, tourSteps, TOUR_MAX, TOUR_MIN } from "./steps";

const ids = (s: ReturnType<typeof tourSteps>) => s.map((x) => x.id);

describe("tutorial con Buru", () => {
  it("entre 5 y 7 pasos para cualquier inicio y tipo, empezando por Buru y acabando en «Listo»", () => {
    for (const start of [...START_IDS, null]) for (const kind of [...KIND_IDS, null]) for (const biz of ["b1", null]) {
      const s = tourSteps({ start, kind, businessId: biz });
      expect(s.length).toBeGreaterThanOrEqual(TOUR_MIN);
      expect(s.length).toBeLessThanOrEqual(TOUR_MAX);
      expect(s[0].id).toBe("hola");
      expect(s.at(-1)!.id).toBe("fin");
      expect(new Set(ids(s)).size).toBe(s.length);
      for (const x of s) { expect(x.title.length).toBeGreaterThan(3); for (const t of x.targets) expect(t).toMatch(/^[a-z:/-]+$/); }
    }
  });

  it("vendo: pedido, quién te debe y stock (si su tipo lleva stock) en su negocio", () => {
    const s = tourSteps({ start: "sell", kind: "resale", businessId: "b1" });
    expect(ids(s)).toEqual(["hola", "pedido", "deben", "stock", "ruta", "aprender", "fin"]);
    expect(s[1]).toMatchObject({ title: "Apunta tu primer pedido", href: "/negocios/b1/pedidos" });
    expect(s[3].href).toBe("/negocios/b1/stock");
    expect(ids(tourSteps({ start: "sell", kind: "services", businessId: "b1" }))).not.toContain("stock");
    expect(tourSteps({ start: "sell", kind: "services", businessId: "b1" })[1].title).toBe("Apunta tu primer encargo");
    expect(tourSteps({ start: "sell", kind: null, businessId: null })[1].href).toBe("/negocios");
  });

  it("creo, las dos y de cero", () => {
    expect(ids(tourSteps({ start: "create", kind: "creator", businessId: "b" }))).toEqual(["hola", "calendario", "idea", "post", "ruta", "aprender", "fin"]);
    expect(ids(tourSteps({ start: "both", kind: "online_shop", businessId: "b" }))).toEqual(["hola", "pedido", "deben", "calendario", "post", "aprender", "fin"]);
    const zero = tourSteps({ start: "zero", kind: null, businessId: null });
    expect(ids(zero)).toEqual(["hola", "ruta", "racha", "aprender", "idea", "fin"]);
    expect(zero.find((x) => x.id === "aprender")!.title).toBe("Tu primera lección en Aprender");
  });

  it("sin respuesta de inicio: por la familia del negocio", () => {
    expect(effectiveStart({ start: null, kind: "ugc", businessId: "b" })).toBe("create");
    expect(effectiveStart({ start: null, kind: "photo_video", businessId: "b" })).toBe("sell");
    expect(effectiveStart({ start: null, kind: null, businessId: null })).toBe("zero");
  });

  it("estado guardado: nunca se fía del jsonb", () => {
    expect(normalizeTour(null)).toEqual({ done: false, step: 0, run: 0 });
    expect(normalizeTour({ tour_done: true, tour_step: 3, tour_run: 2 })).toEqual({ done: true, step: 3, run: 2 });
    expect(normalizeTour({ tour_done: "sí", tour_step: 99, tour_run: -1 })).toEqual({ done: false, step: TOUR_MAX - 1, run: 0 });
    expect(normalizeTour({ tour_step: 1.5 })).toEqual({ done: false, step: 0, run: 0 });
    expect(startFrom({ start: "zero" })).toBe("zero");
    expect(startFrom({ start: "otro" })).toBeNull();
  });

  it("pantalla del paso", () => {
    expect(onStepPage("/negocios/b1/pedidos", "/negocios/b1/pedidos")).toBe(true);
    expect(onStepPage("/negocios/b1", "/negocios/b1/pedidos")).toBe(false);
    expect(onStepPage("/x", null)).toBe(true);
  });
});
