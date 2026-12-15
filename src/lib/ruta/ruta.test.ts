import { describe, expect, it } from "vitest";
import { KIND_IDS, STAGE_IDS } from "@/lib/onboarding/catalog";
import { cardModel, cardPeriods, cardQuery, deltaText, parseCardOptions } from "./card";
import { resolveHref, resolveMission, ROUTE_BY_ID, ROUTES, routeFor } from "./catalog";
import { MISSIONS, MISSION_BY_ID } from "./missions";
import { normalizeDone, normalizeSteps, routeView, syncAuto } from "./progress";

describe("catálogo de rutas", () => {
  it("4–6 etapas de 2–5 misiones, todas existen y sin repetir dentro de la ruta", () => {
    for (const r of ROUTES) {
      expect(r.stages.length).toBeGreaterThanOrEqual(4);
      expect(r.stages.length).toBeLessThanOrEqual(6);
      const ids = r.stages.flatMap((s) => s.missions);
      expect(new Set(ids).size).toBe(ids.length);
      for (const s of r.stages) {
        expect(s.missions.length).toBeGreaterThanOrEqual(2);
        expect(s.missions.length).toBeLessThanOrEqual(5);
        for (const id of s.missions) expect(MISSION_BY_ID.has(id)).toBe(true);
      }
      expect(ids[0]).toBe("start");
    }
  });

  it("cada misión (y cada variante) trae guía: 3–6 pasos y 2–3 consejos", () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    for (const m of MISSIONS) {
      const guides = [m.guide, ...Object.values(m.variants ?? {}).map((v) => v?.guide).filter((g) => g !== undefined)];
      for (const g of guides) {
        expect(g.steps.length, m.id).toBeGreaterThanOrEqual(3);
        expect(g.steps.length, m.id).toBeLessThanOrEqual(6);
        expect(g.tips.length, m.id).toBeGreaterThanOrEqual(2);
        expect(g.tips.length, m.id).toBeLessThanOrEqual(3);
      }
      expect(m.href.startsWith("/"), m.id).toBe(true);
      expect(m.cta.length).toBeGreaterThan(0);
    }
  });

  it("todas las misiones se usan en alguna ruta", () => {
    const used = new Set(ROUTES.flatMap((r) => r.stages.flatMap((s) => s.missions)));
    for (const m of MISSIONS) expect(used.has(m.id), m.id).toBe(true);
  });

  it("ruta según tipo y etapa", () => {
    expect(routeFor(null, null, false)).toBe("organizate");
    expect(routeFor("resale", "idea", true)).toBe("primera-venta");
    expect(routeFor("custom_apparel", "starting", true)).toBe("primera-venta");
    expect(routeFor("photo_video", "starting", true)).toBe("primer-cliente");
    expect(routeFor("ugc", null, true)).toBe("mil-seguidores");
    expect(routeFor("creator", "growing", true)).toBe("mil-seguidores");
    expect(routeFor("online_shop", "growing", true)).toBe("numeros-claros");
    expect(routeFor(null, null, true)).toBe("numeros-claros"); // cuentas de antes (sin tipo)
    for (const k of KIND_IDS) for (const s of [...STAGE_IDS, null]) expect(ROUTE_BY_ID.has(routeFor(k, s, true))).toBe(true);
  });

  it("el punto de partida de la bienvenida manda", () => {
    expect(routeFor("online_shop", "starting", true, "zero")).toBe("primera-venta");
    expect(routeFor("online_shop", "growing", true, "zero")).toBe("primera-venta");
    expect(routeFor("services", "idea", true, "zero")).toBe("primer-cliente");
    expect(routeFor("creator", "idea", true, "zero")).toBe("mil-seguidores");
    expect(routeFor(null, "idea", true, "zero")).toBe("primera-venta");
    expect(routeFor("online_shop", "starting", true, "sell")).toBe("numeros-claros");
    expect(routeFor("services", "starting", true, "sell")).toBe("numeros-claros");
    expect(routeFor("online_shop", "starting", true, "create")).toBe("mil-seguidores");
    expect(routeFor("online_shop", "starting", true, "both")).toBe(routeFor("online_shop", "starting", true));
    expect(routeFor(null, null, false, "zero")).toBe("organizate");
    for (const k of KIND_IDS) for (const st of ["sell", "create", "both", "zero"] as const) expect(ROUTE_BY_ID.has(routeFor(k, null, true, st))).toBe(true);
  });

  it("variantes: manda el tipo, luego la familia", () => {
    expect(resolveMission("priced", "resale")!.guide.steps[0]).toMatch(/Vinted/);
    expect(resolveMission("priced", "photo_video")!.guide.steps[0]).toMatch(/ganar al mes/); // familia servicios
    expect(resolveMission("priced", "online_shop")!.guide.steps[0]).toMatch(/cuesta una unidad/);
    expect(resolveMission("first-sale", "ugc")!.title).toBe("Tu primera colaboración");
    expect(resolveMission("first-sale", "creator")!.title).toBe("Apunta tu primer ingreso");
    expect(resolveMission("nope", null)).toBeNull();
  });

  it("enlaces con negocio", () => {
    expect(resolveHref("/negocios/{biz}/pedidos", "abc")).toBe("/negocios/abc/pedidos");
    expect(resolveHref("/negocios/{biz}/pedidos", null)).toBe("/negocios");
    expect(resolveHref("/notas", null)).toBe("/notas");
  });
});

describe("progreso", () => {
  const route = ROUTE_BY_ID.get("primera-venta")!;
  it("normaliza lo guardado (ids conocidos, fechas válidas, pasos en rango)", () => {
    expect(normalizeDone({ start: "2026-12-15", nope: "2026-12-15", goal: "ayer", priced: 3 })).toEqual({ start: "2026-12-15" });
    expect(normalizeDone(null)).toEqual({});
    expect(normalizeSteps({ priced: [2, 0, 0, -1, 99, "x"], nope: [1] })).toEqual({ priced: [0, 2] });
  });

  it("las automáticas se apuntan con el día en que se detectan y no se pierden", () => {
    const r = syncAuto(route, { onboarded: 1, notes: 2, expenses: 1, orders: 0 }, { goal: "2026-12-01" }, "2026-12-15");
    expect(r.added.sort()).toEqual(["first-expense", "idea-note", "start"]);
    expect(r.done).toMatchObject({ goal: "2026-12-01", start: "2026-12-15", "first-expense": "2026-12-15" });
    expect(syncAuto(route, {}, r.done, "2026-12-16").added).toEqual([]); // aunque baje el recuento, sigue hecha
  });

  it("vista: etapa en curso, siguiente misión y % (con el negocio en los enlaces)", () => {
    const v = routeView(route, { kind: "resale", done: { start: "2026-12-15", "idea-note": "2026-12-15", competitors: "2026-12-15", goal: "2026-12-15" }, businessId: "b1" });
    expect(v.current).toBe(1);
    expect(v.next?.id).toBe("first-product");
    expect(v.next?.link).toBe("/negocios/b1/productos");
    expect(v.done).toBe(4);
    expect(v.pct).toBe(Math.round((4 / v.total) * 100));
    expect(v.stages[0].complete).toBe(true);
    expect(v.stages[0].missions[2].title).toBe("Mira 3 vendedores que revenden lo mismo"); // variante de reventa
  });
});

describe("tarjeta «Mis números»", () => {
  it("opciones de la URL: nombre oculto por defecto, ida y vuelta", () => {
    const d = parseCardOptions(new URLSearchParams(""));
    expect(d).toEqual({ period: "this", format: "story", hideAmounts: false, showName: false, businessId: null });
    const o = { period: "last" as const, format: "post" as const, hideAmounts: true, showName: true, businessId: "0b3c2a8e-1111-4c4c-9a9a-123456789abc" };
    expect(parseCardOptions(new URLSearchParams(cardQuery(o)))).toEqual(o);
    expect(parseCardOptions(new URLSearchParams("negocio=../../x")).businessId).toBeNull();
  });

  it("periodos: este mes contra los mismos días del anterior; mes pasado entero", () => {
    expect(cardPeriods("2026-12-15", "this")).toMatchObject({ current: { from: "2026-12-01", to: "2026-12-15" }, previous: { from: "2026-11-01", to: "2026-11-15" } });
    expect(cardPeriods("2026-03-31", "this").previous).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(cardPeriods("2026-12-15", "last")).toMatchObject({ current: { from: "2026-11-01", to: "2026-11-30" }, previous: { from: "2026-10-01", to: "2026-10-31" }, label: "noviembre 2026" });
    expect(cardPeriods("2026-01-10", "last").current).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });

  it("variaciones", () => {
    expect(deltaText(121, 100)).toEqual({ text: "+21 %", good: true });
    expect(deltaText(80, 100)).toEqual({ text: "−20 %", good: false });
    expect(deltaText(50, 0)).toEqual({ text: "Nuevo", good: true });
    expect(deltaText(0, 0)).toEqual({ text: null, good: null });
  });

  it("con importes y sin ellos (solo % y racha); el nombre solo si se pide", () => {
    const base = { label: "noviembre 2026", name: "Akerra", current: { income: 184_250, expense: 96_310, orders: 41 }, previous: { income: 152_900, expense: 88_000, orders: 33 }, streak: 12 };
    const a = cardModel({ ...base, hideAmounts: false, showName: false });
    expect(a.name).toBeNull();
    expect(a.metrics.map((m) => m.label)).toEqual(["Ventas", "Beneficio", "Pedidos"]);
    expect(a.metrics[0].value).toMatch(/^1\.842,50\s€$/);
    expect(a.metrics[1].delta).toBe("+36 %");
    expect(a.metrics[2]).toMatchObject({ value: "41", delta: "+24 %" });
    const b = cardModel({ ...base, hideAmounts: true, showName: true });
    expect(b.name).toBe("Akerra");
    expect(b.metrics.map((m) => m.value)).toEqual(["+21 %", "+36 %", "+24 %"]);
    expect(JSON.stringify(b)).not.toMatch(/€/);
    expect(b.streak).toBe(12);
  });

  it("beneficio negativo que mejora cuenta como mejora", () => {
    const m = cardModel({ label: "x", name: null, current: { income: 100, expense: 150, orders: 1 }, previous: { income: 100, expense: 200, orders: 1 }, streak: 0, hideAmounts: false, showName: false });
    expect(m.metrics[1]).toMatchObject({ delta: "+50 %", good: true });
  });
});
