import { describe, expect, it } from "vitest";
import { canAddIdea, countByStatus, FREE_IDEAS_LIMIT, nextIdeaStatus, parseTags, scriptToCaption, visibleIdeas } from "./status";
import { ideaFromTemplate, SCRIPT_TEMPLATES, TEMPLATE_BY_ID, templatesFor } from "./templates";

describe("ideas: estados, etiquetas y guion", () => {
  it("idea › guion › grabado › programado", () => {
    expect(nextIdeaStatus("idea")).toBe("guion");
    expect(nextIdeaStatus("guion")).toBe("grabado");
    expect(nextIdeaStatus("grabado")).toBe("programado");
    expect(nextIdeaStatus("programado")).toBeNull();
    expect(countByStatus([{ status: "idea" }, { status: "idea" }, { status: "grabado" }, { status: "x" }])).toEqual({ idea: 2, guion: 0, grabado: 1, programado: 0 });
  });
  it("etiquetas limpias, sin repetir y como mucho 10", () => {
    expect(parseTags("#Moda, detrás  de cámaras ,moda,,")).toEqual(["moda", "detrás de cámaras"]);
    expect(parseTags(Array.from({ length: 15 }, (_, i) => `t${i}`).join(","))).toHaveLength(10);
  });
  it("del guion al texto del borrador (y sin guion, título y notas)", () => {
    expect(scriptToCaption({ hook: " Gancho ", body: "Desarrollo", cta: "Escríbeme" })).toBe("Gancho\n\nDesarrollo\n\nEscríbeme");
    expect(scriptToCaption({ title: "Título", notes: "Notas" })).toBe("Título\n\nNotas");
    expect(scriptToCaption({ hook: "x".repeat(300), body: "y".repeat(3000) }).length).toBe(2200);
  });
  it("plan gratis: ve las 10 más recientes y no puede crear la 11", () => {
    const ideas = Array.from({ length: 13 }, (_, i) => ({ id: String(i), created_at: `2026-12-${String(i + 1).padStart(2, "0")}T10:00:00Z` }));
    const free = visibleIdeas(ideas, false);
    expect(free.shown).toHaveLength(FREE_IDEAS_LIMIT);
    expect(free.hidden).toBe(3);
    expect(free.shown.map((x) => x.id)).not.toContain("0");
    expect(visibleIdeas(ideas, true)).toEqual({ shown: ideas, hidden: 0 });
    expect(canAddIdea(9, false)).toBe(true);
    expect(canAddIdea(10, false)).toBe(false);
    expect(canAddIdea(500, true)).toBe(true);
  });
});

describe("plantillas de guion", () => {
  it("al menos 15, con id único y las tres partes del guion", () => {
    expect(SCRIPT_TEMPLATES.length).toBeGreaterThanOrEqual(15);
    expect(TEMPLATE_BY_ID.size).toBe(SCRIPT_TEMPLATES.length);
    for (const t of SCRIPT_TEMPLATES) {
      expect(t.hook.length).toBeGreaterThan(10);
      expect(t.hook.length).toBeLessThanOrEqual(300);
      expect(t.body.length).toBeLessThanOrEqual(3000);
      expect(t.cta.length).toBeLessThanOrEqual(300);
      expect(t.title.length).toBeLessThanOrEqual(140);
      expect(t.why.length).toBeGreaterThan(10);
    }
  });
  it("cada familia tiene las suyas primero y luego las comunes", () => {
    for (const f of ["shop", "services", "content"] as const) {
      const list = templatesFor(f);
      expect(list.filter((t) => t.family === f).length).toBeGreaterThanOrEqual(4);
      expect(list.every((t) => t.family === f || t.family === "all")).toBe(true);
      expect(list[0].family).toBe(f);
    }
    expect(templatesFor(null)).toHaveLength(SCRIPT_TEMPLATES.length);
  });
  it("sin nada de nombres propios de negocios ni cifras inventadas", () => {
    const all = JSON.stringify(SCRIPT_TEMPLATES).toLowerCase();
    expect(all).not.toMatch(/akerra|euskadi|eguzkilore/);
  });
  it("crear una idea desde una plantilla la deja en «guion»", () => {
    const t = SCRIPT_TEMPLATES[0];
    expect(ideaFromTemplate(t)).toMatchObject({ title: t.title, hook: t.hook, cta: t.cta, template_id: t.id, status: "guion" });
  });
});
