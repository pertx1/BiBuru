import { describe, expect, it } from "vitest";
import { bufferText, clampTarget, contentBuffer, contentPeriod, inRest, isRestDay, postDay, restEnd, restLabel, toItems, type RestPeriod } from "./buffer";

const rest = (p: Partial<RestPeriod>): RestPeriod => ({ starts_on: "2026-12-24", ends_on: "2026-12-26", start_time: null, end_time: null, ...p });
const TODAY = "2026-12-22"; // martes

describe("colchón de contenido", () => {
  it("cuenta los días cubiertos y los huecos de los próximos N", () => {
    const b = contentBuffer({
      today: TODAY, target: 7, rests: [],
      items: [{ day: "2026-12-22", draft: false, businessId: null }, { day: "2026-12-23", draft: false, businessId: null }, { day: "2026-12-23", draft: false, businessId: null },
        { day: "2026-12-25", draft: true, businessId: null }, { day: "2026-12-29", draft: false, businessId: null } /* fuera: día 8 */],
    });
    expect(b.days.map((d) => d.status)).toEqual(["covered", "covered", "gap", "draft", "gap", "gap", "gap"]);
    expect(b).toMatchObject({ needed: 7, covered: 3, drafts: 1, rest: 0, firstGap: "2026-12-24", runway: 2 });
    expect(b.days[1].count).toBe(2);
    expect(bufferText(b)).toBe("Tienes 3 de 7 días cubiertos (1 solo en borrador)");
  });

  it("los días de descanso no son huecos ni hay que cubrirlos", () => {
    const b = contentBuffer({ today: TODAY, target: 7, rests: [rest({})], items: [{ day: "2026-12-22", draft: false, businessId: null }, { day: "2026-12-23", draft: false, businessId: null }] });
    expect(b.days.map((d) => d.status)).toEqual(["covered", "covered", "rest", "rest", "rest", "gap", "gap"]);
    expect(b).toMatchObject({ needed: 4, covered: 2, rest: 3, firstGap: "2026-12-27", runway: 5 });
    expect(bufferText(b)).toBe("Tienes 2 de 4 días cubiertos (3 de descanso)");
  });

  it("todo cubierto y todo descanso", () => {
    const items = Array.from({ length: 3 }, (_, k) => ({ day: `2026-12-2${2 + k}`, draft: false, businessId: null }));
    expect(bufferText(contentBuffer({ today: TODAY, target: 3, rests: [], items }))).toBe("Tienes los 3 días cubiertos");
    expect(bufferText(contentBuffer({ today: TODAY, target: 3, rests: [rest({ starts_on: "2026-12-20", ends_on: "2026-12-31" })], items: [] }))).toBe("Descansas los próximos 3 días: no hace falta publicar.");
  });

  it("objetivo dentro de 1–60, 7 por defecto", () => {
    expect(clampTarget(undefined)).toBe(7);
    expect(clampTarget(0)).toBe(7);
    expect(clampTarget(14)).toBe(14);
    expect(clampTarget(999)).toBe(60);
  });

  it("día de pared en Madrid (no UTC) y filtro por negocio/estado", () => {
    expect(postDay("2026-12-22T23:30:00Z", "Europe/Madrid")).toBe("2026-12-23"); // 00:30 en Madrid
    expect(postDay("2026-07-01T22:30:00Z", "Europe/Madrid")).toBe("2026-07-02"); // verano: +2
    const posts = [
      { scheduled_at: "2026-12-22T10:00:00Z", status: "programada", business_id: "a" },
      { scheduled_at: "2026-12-23T10:00:00Z", status: "error", business_id: "a" },
      { scheduled_at: null, status: "borrador", business_id: "a" },
      { scheduled_at: "2026-12-24T10:00:00Z", status: "borrador", business_id: "b" },
    ];
    expect(toItems(posts, "Europe/Madrid")).toEqual([{ day: "2026-12-22", draft: false, businessId: "a" }, { day: "2026-12-24", draft: true, businessId: "b" }]);
    expect(toItems(posts, "Europe/Madrid", "a")).toHaveLength(1);
  });
});

describe("modo descanso", () => {
  it("días enteros y horas sueltas", () => {
    const r = [rest({})];
    expect(isRestDay("2026-12-24", r)).toBe(true);
    expect(isRestDay("2026-12-26", r)).toBe(true);
    expect(isRestDay("2026-12-27", r)).toBe(false);
    // Solo una tarde: no es día de descanso entero, pero calla los avisos esas horas.
    const tarde = [rest({ starts_on: "2026-12-24", ends_on: "2026-12-24", start_time: "15:00:00", end_time: "21:00:00" })];
    expect(isRestDay("2026-12-24", tarde)).toBe(false);
    expect(inRest({ date: "2026-12-24", time: "15:00" }, tarde)).toBe(true);
    expect(inRest({ date: "2026-12-24", time: "21:00" }, tarde)).toBe(false);
    expect(inRest({ date: "2026-12-24", time: "14:59" }, tarde)).toBe(false);
    // Desde las 18:00 del 24 hasta el 26 entero: el 24 no es día entero; el 25 y el 26 sí. «24:00» = fin del día.
    const desde = [rest({ start_time: "18:00", end_time: "24:00:00" })];
    expect(isRestDay("2026-12-24", desde)).toBe(false);
    expect(isRestDay("2026-12-26", desde)).toBe(true);
    expect(inRest({ date: "2026-12-26", time: "23:59" }, desde)).toBe(true);
    expect(inRest({ date: "2026-12-27", time: "00:00" }, desde)).toBe(false);
  });

  it("fin del descanso en curso (une los que se tocan)", () => {
    const r = [rest({}), rest({ starts_on: "2026-12-27", ends_on: "2026-12-27", end_time: "10:00" })];
    expect(restEnd({ date: "2026-12-25", time: "12:00" }, r)).toEqual({ date: "2026-12-27", time: "10:00" });
    expect(restEnd({ date: "2026-12-28", time: "12:00" }, r)).toBeNull();
  });

  it("la Revisión no cuenta el descanso como hueco", () => {
    const items = [{ day: "2026-12-21", draft: false, businessId: null }, { day: "2026-12-22", draft: true, businessId: null }];
    expect(contentPeriod({ from: "2026-12-21", to: "2026-12-27", items, rests: [rest({})] })).toEqual({ published: 1, gaps: 3, rest: 3, days: 7 });
  });

  it("textos", () => {
    expect(restLabel(rest({}))).toBe("del 24 al 26/12");
    expect(restLabel(rest({ ends_on: "2027-01-02" }))).toBe("del 24/12 al 2/1");
    expect(restLabel(rest({ ends_on: "2026-12-24", start_time: "15:00:00", end_time: "21:00:00" }))).toBe("24/12 de 15:00 a 21:00");
    expect(restLabel(rest({ start_time: "18:00:00" }))).toBe("del 24/12 18:00 al 26/12");
  });
});
