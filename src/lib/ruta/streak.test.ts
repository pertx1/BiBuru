import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { computeStreak, localDay, nextMilestone } from "./streak";

/** Días seguidos que terminan en `end` (incluido). */
const run = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, -i));

// 2026-12-14 es lunes; 2026-12-15, martes.
describe("racha", () => {
  it("sin actividad: 0 y sin peligro", () => {
    const s = computeStreak([], "2026-12-15");
    expect(s).toMatchObject({ current: 0, best: 0, activeToday: false, atRisk: false, freezeLeft: true });
    expect(s.week.map((d) => d.mark)).toEqual(["missed", "today", "future", "future", "future", "future", "future"]);
  });

  it("días seguidos hasta hoy", () => {
    const s = computeStreak(run("2026-12-15", 5), "2026-12-15");
    expect(s).toMatchObject({ current: 5, best: 5, activeToday: true, atRisk: false });
  });

  it("hoy aún sin nada no rompe: racha viva y en peligro", () => {
    const s = computeStreak(run("2026-12-14", 4), "2026-12-15");
    expect(s).toMatchObject({ current: 4, activeToday: false, atRisk: true, freezeLeft: true });
    expect(s.week[1].mark).toBe("today");
  });

  it("congelador: un día perdido por semana no rompe (y no suma)", () => {
    // jue 10, vie 11, (sáb 12 perdido), dom 13, lun 14
    const s = computeStreak(["2026-12-10", "2026-12-11", "2026-12-13", "2026-12-14"], "2026-12-14");
    expect(s.current).toBe(4);
    expect(s.frozen).toEqual(["2026-12-12"]);
    expect(s.freezeLeft).toBe(true); // el congelador gastado era de la semana pasada
  });

  it("dos días perdidos en la misma semana la rompen", () => {
    // lun 7 a mié 9 activos, jue 10 perdido (congelado), vie 11 activo, sáb 12 perdido → rota, dom 13 activo
    const s = computeStreak(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-11", "2026-12-13"], "2026-12-13");
    expect(s.current).toBe(1);
    expect(s.best).toBe(4);
    expect(s.frozen).toEqual([]);
  });

  it("perder dos días seguidos que caen en semanas distintas: un congelador en cada una", () => {
    // dom 13 y lun 14 perdidos (semanas distintas), mar 15 activo
    const s = computeStreak(["2026-12-11", "2026-12-12", "2026-12-15"], "2026-12-15");
    expect(s.current).toBe(3);
    expect(s.frozen).toEqual(["2026-12-13", "2026-12-14"]);
    expect(s.freezeLeft).toBe(false);
    expect(s.week[0].mark).toBe("frozen");
  });

  it("ayer perdido con el congelador ya gastado esta semana: se rompe", () => {
    // lun 14 perdido (congelado)… no: semana del 14. mar 15 activo, mié 16 perdido, jue 17 hoy sin nada.
    const s = computeStreak(["2026-12-13", "2026-12-15"], "2026-12-17");
    // 14 congelado (semana 14), 16 perdido en la misma semana → rota; hoy sin nada.
    expect(s.current).toBe(0);
    expect(s.atRisk).toBe(false);
    expect(s.best).toBe(2);
  });

  it("ignora repetidos, desordenados, futuros y basura", () => {
    const s = computeStreak(["2026-12-15", "2026-12-14", "2026-12-15", "2026-12-20", "x"], "2026-12-15");
    expect(s.current).toBe(2);
  });

  it("cambio de hora: los días son de pared (ni se saltan ni se duplican)", () => {
    // Domingo 29/03/2026 (se adelanta la hora) y domingo 25/10/2026 (se atrasa): racha seguida alrededor.
    expect(computeStreak(run("2026-03-31", 5), "2026-03-31").current).toBe(5);
    expect(computeStreak(run("2026-10-27", 5), "2026-10-27").current).toBe(5);
    // Una nota a las 23:30 de Madrid el 25/10 (ya en invierno, UTC+1) es del 25, no del 26.
    expect(localDay("2026-10-25T22:30:00Z", "Europe/Madrid")).toBe("2026-10-25");
    expect(localDay("2026-10-25T23:30:00Z", "Europe/Madrid")).toBe("2026-10-26");
    // 29/03: a las 00:30 UTC ya son las 01:30 (UTC+1) en Madrid; a las 22:30 UTC, las 00:30 del 30 (UTC+2).
    expect(localDay("2026-03-29T00:30:00Z", "Europe/Madrid")).toBe("2026-03-29");
    expect(localDay("2026-03-29T22:30:00Z", "Europe/Madrid")).toBe("2026-03-30");
  });

  it("hitos", () => {
    expect(nextMilestone(0)).toBe(3);
    expect(nextMilestone(7)).toBe(14);
    expect(nextMilestone(365)).toBe(400);
  });
});
