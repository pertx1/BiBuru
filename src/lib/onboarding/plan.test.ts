import { describe, expect, it } from "vitest";
import { normalizeLayout, SEED_WIDGETS, WIDGET_BY_TYPE } from "@/lib/home/layout";
import { normalizeTabs } from "@/lib/home/nav";
import { AGE_RANGE_IDS, HEARD_FROM_IDS, KIND_IDS, KINDS, START_IDS, STARTS, type Kind } from "./catalog";
import {
  applyStart, channelsFor, chapterOf, presetFor, chaptersFor, clampGoal, expenseCategoriesFor, familyOf, firstName, firstSteps, goalEquivalents, goalFor, homeLayoutFor, inQuiet,
  letterDate, modulesFor, needsBusiness, progressOf, quietLength, shiftTime, sliderToValue, stepsFor, suggestKind, tabsFor, typeDigit, uiPrefsFor,
  normalizeQuietDays, quietDaysLabel, suggestChannels, understood, valueToSlider,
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

describe("onboarding · preguntas y tipos nuevos (16/12)", () => {
  it("edad y origen van en la parte 1, tras el nombre y antes de las frases", () => {
    const all = stepsFor(["products"], goalFor(modulesFor("online_shop")));
    expect(all.indexOf("age")).toBe(all.indexOf("start") + 1);
    expect(all.indexOf("heard")).toBeGreaterThan(all.indexOf("use"));
    expect(all.indexOf("heard")).toBeLessThan(all.indexOf("statements"));
    expect(chapterOf(["products"], "age")).toBe(0);
    expect(chapterOf(["products"], "heard")).toBe(0);
    expect(AGE_RANGE_IDS).toContain("undisclosed");
    expect(HEARD_FROM_IDS).toEqual(["tiktok", "instagram", "youtube", "friend", "google", "other"]);
  });

  it("los tipos nuevos existen con sus módulos y «Otra cosa» va la última", () => {
    expect(KIND_IDS.at(-1)).toBe("other");
    expect(modulesFor("resale")).toEqual(["sales", "stock", "expenses", "social", "goals"]);
    expect(modulesFor("digital")).not.toContain("stock");
    expect(modulesFor("ugc")).toContain("content");
    expect(modulesFor("custom_made")).toContain("stock");
    expect(modulesFor("photo_video")).toEqual(["sales", "expenses", "content", "goals"]);
    for (const k of KINDS) expect(k.modules.length).toBeGreaterThan(0);
  });

  it("ropa personalizada: estampar enciende Producción (solo dueño); comprar hecho, no", () => {
    expect(modulesFor("custom_apparel", { allowProduction: true, apparelMode: "print" })).toContain("production");
    expect(modulesFor("custom_apparel", { allowProduction: true, apparelMode: null })).toContain("production");
    expect(modulesFor("custom_apparel", { allowProduction: true, apparelMode: "stock" })).not.toContain("production");
    expect(modulesFor("custom_apparel", { allowProduction: false, apparelMode: "print" })).not.toContain("production");
    expect(modulesFor("custom_apparel", { apparelMode: "stock" })).toEqual(["sales", "stock", "expenses", "content", "social", "goals"]);
  });

  it("primeros pasos propios de cada tipo nuevo", () => {
    const steps = (kind: Kind, apparelMode: "print" | "stock" | null = null) =>
      firstSteps({ useCases: ["products"], statements: {}, business: { name: "A", kind, color: "#1951fc", modules: modulesFor(kind), apparelMode } });
    expect(steps("resale").join()).toMatch(/Vinted/);
    expect(steps("digital").join()).toMatch(/Gumroad/);
    expect(steps("ugc").join()).toMatch(/marca/);
    expect(steps("custom_made").join()).toMatch(/encargo personalizado/);
    expect(steps("photo_video").join()).toMatch(/sesión/);
    expect(steps("custom_apparel", "print").join()).toMatch(/DTF/);
    expect(steps("custom_apparel", "stock").join()).toMatch(/por talla/);
    for (const k of KIND_IDS) {
      const s = steps(k);
      expect(s.length).toBeGreaterThanOrEqual(3);
      expect(s.length).toBeLessThanOrEqual(5);
      expect(new Set(s).size).toBe(s.length);
    }
  });

  it("barra inferior: válida, ≤ 5, empieza en Inicio y encaja con lo encendido", () => {
    for (const k of KIND_IDS) {
      const t = tabsFor({ kind: k, modules: modulesFor(k) });
      expect(normalizeTabs(t)).toEqual(t);
      expect(t).not.toContain("ruta");
      expect(t).toContain("tareas");
    }
    expect(tabsFor({ kind: "resale", modules: modulesFor("resale") }).slice(0, 2)).toEqual(["inicio", "negocios"]);
    expect(tabsFor({ kind: "creator", modules: modulesFor("creator") }).slice(0, 3)).toEqual(["inicio", "redes", "calendario"]);
    expect(tabsFor({ kind: "photo_video", modules: modulesFor("photo_video") })).toContain("calendario");
    expect(tabsFor({ kind: "personal_brand", modules: modulesFor("personal_brand") })).not.toContain("negocios");
    expect(tabsFor({ kind: "resale", modules: ["sales", "goals"] })).not.toContain("redes");
    expect(tabsFor(null)).toEqual(["inicio", "tareas", "calendario", "notas", "ahorro"]);
  });
  it("cuentas que no son del dueño: barra simple «Inicio · Vender · Crear · Tareas · Ruta» (sin perfil, lo personal)", () => {
    expect(tabsFor({ kind: "resale", modules: modulesFor("resale") }, { simple: true })).toEqual(["inicio", "negocios", "crear", "tareas", "ruta"]);
    expect(tabsFor({ kind: "creator", modules: modulesFor("creator") }, { simple: true })).toEqual(["inicio", "negocios", "crear", "tareas", "ruta"]);
    expect(tabsFor(null, { simple: true })).toEqual(["inicio", "tareas", "calendario", "notas", "ruta"]);
    expect(uiPrefsFor({ kind: "resale", modules: modulesFor("resale") }, { simple: true }).mobile_tabs).toEqual(["inicio", "negocios", "crear", "tareas", "ruta"]);
  });

  it("Inicio: widgets del catálogo, sin repetir y según el tipo", () => {
    const types = (k: Kind | null, mods = k ? modulesFor(k) : []) => homeLayoutFor(k === null && mods.length === 0 ? null : { kind: k, modules: mods }).map((w) => w.type);
    for (const k of KIND_IDS) {
      const l = homeLayoutFor({ kind: k, modules: modulesFor(k) });
      expect(l.length).toBeGreaterThanOrEqual(5);
      expect(normalizeLayout(l)).toEqual(l); // sobrevive a la normalización tal cual
      expect(new Set(l.map((w) => w.type)).size).toBe(l.length);
      for (const w of l) expect(WIDGET_BY_TYPE.has(w.type)).toBe(true);
    }
    // «Tu ruta» siempre arriba del todo en las cuentas nuevas.
    for (const k of [...KIND_IDS, null]) expect(types(k)[0]).toBe("ruta");
    expect(types("resale").slice(1, 4)).toEqual(["finance-summary", "orders", "stock-missing"]);
    expect(types("creator").slice(1, 3)).toEqual(["social-followers", "social-upcoming"]);
    expect(types("photo_video").slice(1, 3)).toEqual(["pending-receivables", "tasks-today"]);
    expect(types("photo_video")).toContain("agenda-today");
    // Sin el módulo, no sale su widget.
    expect(types("digital")).not.toContain("stock-missing");
    expect(types("personal_brand")).not.toContain("orders");
    expect(types("ugc")).not.toContain("social-followers");
    expect(homeLayoutFor({ kind: "resale", modules: modulesFor("resale") }).find((w) => w.type === "orders")?.settings.show).toBe("pending");
    expect(types(null)).toContain("savings");
  });

  it("preferencias completas: los widgets fijos ya cuentan como añadidos", () => {
    const p = uiPrefsFor({ kind: "resale", modules: modulesFor("resale") });
    expect(p.seeded_widgets).toEqual(SEED_WIDGETS.map((s) => s.type));
    expect(p.mobile_tabs.length).toBeLessThanOrEqual(5);
    expect(familyOf(null)).toBe("services");
    expect(familyOf("ugc")).toBe("content");
  });

  it("categorías de gasto y canales por tipo (solo con el módulo)", () => {
    expect(expenseCategoriesFor("photo_video", modulesFor("photo_video")).map((c) => c.name)).toEqual(["Equipo", "Desplazamientos"]);
    expect(expenseCategoriesFor("personal_brand", modulesFor("personal_brand"))).toEqual([]);
    expect(expenseCategoriesFor("resale", ["sales"])).toEqual([]);
    for (const k of KIND_IDS) for (const c of expenseCategoriesFor(k, modulesFor(k))) {
      expect(c.color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(c.name.length).toBeLessThanOrEqual(60);
    }
    expect(channelsFor("resale", modulesFor("resale"))).toEqual(["Vinted", "Wallapop", "En persona"]);
    expect(channelsFor("digital", modulesFor("digital"))).toEqual(["Gumroad", "Hotmart", "Web"]);
    expect(channelsFor("creator", modulesFor("creator"))).toEqual([]);
  });
  it("«Web» (que marca el pedido como pagado) solo se sugiere a tienda online y digitales", () => {
    for (const k of KIND_IDS) {
      const hasWeb = channelsFor(k, modulesFor(k)).some((c) => /web/i.test(c));
      expect(hasWeb, k).toBe(k === "online_shop" || k === "digital");
    }
  });
  it("canales sugeridos en el pedido: los usados primero y luego los del tipo que falten", () => {
    expect(suggestChannels(["Instagram", " vinted ", null, ""], "resale")).toEqual(["Instagram", "vinted", "Wallapop", "En persona"]);
    expect(suggestChannels(["Wallapop"], null)).toEqual(["Wallapop"]);
    expect(suggestChannels([], "creator")).toEqual([]);
    expect(suggestChannels([], "inventado")).toEqual([]);
    expect(suggestChannels(["Recomendacion"], "services")).toEqual(["Recomendacion", "Instagram", "Correo"]);
    expect(suggestChannels(["a", "b", "c"], "online_shop", 4)).toEqual(["a", "b", "c", "Web"]);
  });
});

describe("onboarding · días sin avisos", () => {
  it("se guardan ordenados, sin repetir; ninguno = null", () => {
    expect(normalizeQuietDays([0, 6, 6])).toEqual([0, 6]);
    expect(normalizeQuietDays([])).toBeNull();
    expect(normalizeQuietDays(null)).toBeNull();
    expect(normalizeQuietDays([7, -1, 1.5, 3])).toEqual([3]);
  });
  it("texto de lunes a domingo", () => {
    expect(quietDaysLabel([0, 6])).toBe("Sábado y domingo");
    expect(quietDaysLabel([0, 1, 3])).toBe("Lunes, miércoles y domingo");
    expect(quietDaysLabel([5])).toBe("Viernes");
    expect(quietDaysLabel(null)).toBeNull();
  });
});

describe("onboarding · «¿Ya vendes, ya creas o empiezas de cero?»", () => {
  it("es la primera pregunta tras el nombre, en la parte 1, con o sin perfil", () => {
    for (const uc of [["products"], ["personal"]] as const) {
      const all = stepsFor(uc, goalFor(modulesFor("online_shop")));
      expect(all.indexOf("start")).toBe(all.indexOf("name") + 1);
      expect(chapterOf(uc, "start")).toBe(0);
    }
    expect(START_IDS).toEqual(["sell", "create", "both", "zero"]);
    expect(STARTS.map((s) => s.label)).toEqual(["Vendo", "Creo contenido", "Las dos", "Empiezo de cero"]);
  });

  it("preselecciona uso y etapa (y con ello el tipo)", () => {
    expect(presetFor("sell")).toEqual({ useCases: ["products"], stage: "starting" });
    expect(presetFor("create")).toEqual({ useCases: ["content"], stage: "starting" });
    expect(presetFor("both")).toEqual({ useCases: ["products", "content"], stage: "starting" });
    expect(presetFor("zero")).toEqual({ useCases: [], stage: "idea" });
    expect(presetFor(null)).toEqual({ useCases: [], stage: null });
    expect(suggestKind(presetFor("create").useCases)).toBe("creator");
    expect(suggestKind(presetFor("sell").useCases)).toBe("online_shop");
  });

  it("cambiar de respuesta no pisa lo que la persona ya tocó", () => {
    expect(applyStart({ useCases: [], stage: null }, null, "sell")).toEqual({ useCases: ["products"], stage: "starting" });
    // Cambia de «Vendo» a «Creo»: lo preseleccionado se sustituye.
    expect(applyStart({ useCases: ["products"], stage: "starting" }, "sell", "create")).toEqual({ useCases: ["content"], stage: "starting" });
    // Ya lo había cambiado a mano: se respeta.
    expect(applyStart({ useCases: ["services"], stage: "growing" }, "sell", "zero")).toEqual({ useCases: ["services"], stage: "growing" });
    // Volvía de más adelante sin respuesta previa: tampoco se pisa.
    expect(applyStart({ useCases: ["clients"], stage: "several" }, null, "create")).toEqual({ useCases: ["clients"], stage: "several" });
  });

  it("barra simple: mismo contenido, distinto orden; el dueño no cambia", () => {
    const shop = { kind: "online_shop" as const, modules: modulesFor("online_shop") };
    const sorted = (t: string[]) => [...t].sort();
    expect(tabsFor(shop, { simple: true, start: "sell" })).toEqual(["inicio", "negocios", "crear", "tareas", "ruta"]);
    expect(tabsFor(shop, { simple: true, start: "both" })).toEqual(["inicio", "negocios", "crear", "tareas", "ruta"]);
    expect(tabsFor(shop, { simple: true, start: "create" })).toEqual(["inicio", "crear", "negocios", "tareas", "ruta"]);
    expect(tabsFor(shop, { simple: true, start: "zero" })).toEqual(["inicio", "ruta", "negocios", "crear", "tareas"]);
    expect(tabsFor(null, { simple: true, start: "zero" })).toEqual(["inicio", "ruta", "tareas", "calendario", "notas"]);
    expect(tabsFor(null, { simple: true, start: "create" })).toEqual(["inicio", "tareas", "calendario", "notas", "ruta"]);
    for (const st of START_IDS) {
      expect(sorted(tabsFor(shop, { simple: true, start: st }))).toEqual(sorted(tabsFor(shop, { simple: true })));
      expect(normalizeTabs(tabsFor(shop, { simple: true, start: st }))).toEqual(tabsFor(shop, { simple: true, start: st }));
      expect(tabsFor(shop, { start: st })).toEqual(tabsFor(shop)); // barra del dueño: igual
    }
  });

  it("Inicio: sube lo suyo bajo «Tu ruta» sin quitar nada", () => {
    const shop = { kind: "online_shop" as const, modules: modulesFor("online_shop") };
    const types = (st?: (typeof START_IDS)[number]) => homeLayoutFor(shop, { start: st }).map((w) => w.type);
    expect(types("sell").slice(0, 3)).toEqual(["ruta", "orders", "pending-receivables"]);
    expect(types("create").slice(0, 2)).toEqual(["ruta", "social-followers"]); // la tienda no lleva «Próximas publicaciones»: solo sube lo que hay
    expect(types("zero")).toEqual(types());
    for (const st of START_IDS) expect([...types(st)].sort()).toEqual([...types()].sort());
    const prefs = uiPrefsFor(shop, { simple: true, start: "create" });
    expect(prefs.mobile_tabs[1]).toBe("crear");
    expect(normalizeLayout(prefs.home_widgets)).toEqual(prefs.home_widgets);
  });
});
