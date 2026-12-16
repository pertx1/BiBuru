import { describe, expect, it } from "vitest";
import { KIND_IDS } from "@/lib/onboarding/catalog";
import { COURSES, EXERCISE_BY_ID, LESSON_INDEX, courseLessons, recommendedCourse } from "./content";
import {
  accuracy, addDayXp, applyLesson, applyReview, calcOk, canOpen, correctText, dueReview, isCorrect, lessonXp, normalizeProgress, parseNumberEs,
  pathNodes, seededShuffle, shuffleNotSame, weekLeague, type Progress,
  canPlay, formatWait, gainHeart, gradeAnswer, HEART_REFILL_MS, heartsInfo, heartsNow, spendHeart,
} from "./engine";
import { can } from "@/lib/billing/plans";
import type { CalcEx, Exercise } from "./types";

const all = COURSES.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((e) => ({ c, u, l, e })))));

describe("contenido de Aprender", () => {
  it("volumen mínimo: tronco común 4×4 y 2×4 por familia", () => {
    const base = COURSES.find((c) => c.family === null)!;
    expect(base.units.length).toBeGreaterThanOrEqual(4);
    for (const u of base.units) expect(u.lessons.length).toBeGreaterThanOrEqual(4);
    for (const fam of ["shop", "services", "content"] as const) {
      const c = COURSES.find((x) => x.family === fam)!;
      expect(c, fam).toBeTruthy();
      expect(c.units.length).toBeGreaterThanOrEqual(2);
      for (const u of c.units) expect(u.lessons.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("ids únicos (cursos, unidades, lecciones y ejercicios) y con formato seguro", () => {
    const ids = [...COURSES.map((c) => c.id), ...COURSES.flatMap((c) => c.units.map((u) => `u:${u.id}`)), ...COURSES.flatMap(courseLessons).map((l) => l.id)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(EXERCISE_BY_ID.size).toBe(all.length);
    for (const id of [...LESSON_INDEX.keys(), ...EXERCISE_BY_ID.keys()]) expect(id).toMatch(/^[a-z0-9-]{1,60}$/);
  });

  it("cada lección: 8–12 ejercicios, al menos 4 tipos distintos y su explicación", () => {
    for (const l of COURSES.flatMap(courseLessons)) {
      expect(l.exercises.length, l.id).toBeGreaterThanOrEqual(8);
      expect(l.exercises.length, l.id).toBeLessThanOrEqual(12);
      expect(new Set(l.exercises.map((e) => e.kind)).size, l.id).toBeGreaterThanOrEqual(4);
      for (const e of l.exercises) expect(e.explain.length, e.id).toBeGreaterThan(20);
    }
  });

  it("cada curso usa los 7 tipos de ejercicio", () => {
    for (const c of COURSES) expect(new Set(c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((e) => e.kind)))).size, c.id).toBe(7);
  });

  it("una sola respuesta correcta y sin opciones repetidas", () => {
    for (const { e } of all) {
      if (e.kind === "choice" || e.kind === "fill" || e.kind === "scenario") {
        expect(e.options.length, e.id).toBeGreaterThanOrEqual(2);
        expect(new Set(e.options).size, e.id).toBe(e.options.length);
        expect(Number.isInteger(e.answer) && e.answer >= 0 && e.answer < e.options.length, e.id).toBe(true);
      }
      if (e.kind === "order") { expect(e.steps.length, e.id).toBeGreaterThanOrEqual(3); expect(new Set(e.steps).size, e.id).toBe(e.steps.length); }
      if (e.kind === "match") {
        expect(e.pairs.length, e.id).toBeGreaterThanOrEqual(3);
        expect(new Set(e.pairs.map((p) => p[0])).size, e.id).toBe(e.pairs.length);
        expect(new Set(e.pairs.map((p) => p[1])).size, e.id).toBe(e.pairs.length);
      }
      if (e.kind === "calc") { expect(Number.isFinite(e.answer), e.id).toBe(true); expect(e.prompt, e.id).toMatch(/ejemplo/i); }
      if (e.kind === "truefalse") expect(typeof e.answer, e.id).toBe("boolean");
    }
  });

  it("sin temas vetados en los textos", () => {
    const text = JSON.stringify(COURSES).toLowerCase();
    for (const bad of ["dac7", "hacienda", "akerra", "euskadi", "eguzkilore"]) expect(text).not.toContain(bad);
  });

  it("curso recomendado por tipo de negocio (todos los tipos tienen uno)", () => {
    expect(recommendedCourse(null).id).toBe("base");
    expect(recommendedCourse("resale").id).toBe("tienda");
    expect(recommendedCourse("photo_video").id).toBe("servicios");
    expect(recommendedCourse("ugc").id).toBe("contenido");
    for (const k of KIND_IDS) expect(recommendedCourse(k).family).not.toBeNull();
  });
});

describe("motor de Aprender", () => {
  const course = COURSES[0];
  const lessons = courseLessons(course);
  const today = "2026-12-16"; // miércoles

  it("camino: la primera abierta, el resto se abre en orden; en gratis, candado de pago salvo la primera", () => {
    const n0 = pathNodes(course, {}, true);
    expect(n0[0].state).toBe("current");
    expect(n0[1].state).toBe("locked");
    const done = { [lessons[0].id]: { d: today, n: 1, b: 100 } };
    const n1 = pathNodes(course, done, true);
    expect(n1.slice(0, 3).map((n) => n.state)).toEqual(["done", "current", "locked"]);
    const free = pathNodes(course, done, false);
    expect(free[0].state).toBe("done");
    expect(free.slice(1).every((n) => n.state === "paywall")).toBe(true);
    expect(canOpen(course, lessons[1].id, done, false)).toBe("paywall");
    expect(canOpen(course, "no-existe", done, true)).toBe("locked");
  });

  it("XP y precisión", () => {
    expect(accuracy(8, 2)).toBe(75);
    expect(accuracy(0, 0)).toBe(0);
    expect(lessonXp(true, 0)).toBe(15);
    expect(lessonXp(true, 3)).toBe(10);
    expect(lessonXp(false, 0)).toBe(5);
  });

  it("terminar una lección: XP del día, mejor precisión y fallos al repaso para mañana", () => {
    const l = lessons[0];
    const ids = l.exercises.map((e) => e.id);
    const p0 = normalizeProgress(null);
    const r = applyLesson(p0, l.id, ids, [ids[2], ids[2], "ajeno-1"], today);
    expect(r).toMatchObject({ xp: 10, firstTime: true, accuracy: accuracy(ids.length, 1) });
    expect(r.progress.days).toEqual({ [today]: 10 });
    expect(r.progress.review).toEqual({ [ids[2]]: { b: 1, d: "2026-12-17" } });
    const again = applyLesson(r.progress, l.id, ids, [], "2026-12-17");
    expect(again.xp).toBe(5);
    expect(again.progress.lessons[l.id]).toEqual({ d: today, n: 2, b: 100 });
    expect(again.progress.xp).toBe(15);
  });

  it("repaso espaciado: sube de caja al acertar, vuelve a la 1 al fallar y sale tras la 5", () => {
    let rv: Record<string, { b: number; d: string }> = { a: { b: 1, d: today }, b: { b: 3, d: "2026-12-10" }, c: { b: 5, d: today }, z: { b: 1, d: "2026-12-20" } };
    expect(dueReview(rv, today, () => true)).toEqual(["b", "a", "c"]);
    expect(dueReview(rv, today, (id) => id !== "b")).toEqual(["a", "c"]);
    rv = applyReview(rv, [{ id: "a", ok: true }, { id: "b", ok: false }, { id: "c", ok: true }, { id: "nada", ok: true }], today);
    expect(rv).toEqual({ a: { b: 2, d: "2026-12-19" }, b: { b: 1, d: "2026-12-17" }, z: { b: 1, d: "2026-12-20" } });
  });

  it("liga semanal: contra tu semana anterior (lunes a domingo)", () => {
    const days = { "2026-12-07": 20, "2026-12-13": 15, "2026-12-14": 10, "2026-12-16": 12, "2026-12-06": 99 };
    const lg = weekLeague(days, today);
    expect(lg).toMatchObject({ thisWeek: 22, lastWeek: 35, weekStart: "2026-12-14", daysLeft: 4, beat: false, toBeat: 14 });
    expect(lg.days.map((d) => d.xp)).toEqual([10, 0, 12, 0, 0, 0, 0]);
    expect(weekLeague({}, today)).toMatchObject({ thisWeek: 0, lastWeek: 0, beat: false, toBeat: 1 });
  });

  it("addDayXp acumula y olvida lo de hace más de 400 días", () => {
    expect(addDayXp({ "2025-01-01": 5, [today]: 3 }, today, 4)).toEqual({ [today]: 7 });
  });

  it("normalizeProgress no se fía del jsonb", () => {
    const p: Progress = normalizeProgress({ course_id: "tienda", xp: -3, lessons: { a: { d: "2026-12-01", n: 2, b: 140 }, b: "x", c: { d: "mal" } }, days: { "2026-12-01": 5, mal: 3, "2026-12-02": "x" }, review: [] });
    expect(p).toEqual({ courseId: "tienda", xp: 0, lessons: { a: { d: "2026-12-01", n: 2, b: 100 } }, days: { "2026-12-01": 5 }, review: {}, hearts: 5, heartsAt: null });
  });

  it("números a la española", () => {
    expect(parseNumberEs("12,50 €")).toBe(12.5);
    expect(parseNumberEs("1.234,5")).toBe(1234.5);
    expect(parseNumberEs("2.000")).toBe(2000);
    expect(parseNumberEs("60 %")).toBe(60);
    expect(parseNumberEs("0.85")).toBe(0.85);
    expect(parseNumberEs("abc")).toBeNull();
    expect(parseNumberEs("")).toBeNull();
    const ex = { kind: "calc", id: "x", prompt: "", unit: "€", answer: 4.5, explain: "" } as CalcEx;
    expect(calcOk(ex, "4,5")).toBe(true);
    expect(calcOk(ex, "4,50 €")).toBe(true);
    expect(calcOk(ex, "4,6")).toBe(false);
    expect(correctText(ex)).toBe("4,50 €");
  });

  it("corrección de cada tipo", () => {
    const ex = (id: string) => EXERCISE_BY_ID.get(id)!.exercise as Exercise;
    for (const { e } of all) {
      const good = e.kind === "truefalse" ? e.answer : e.kind === "order" ? [...e.steps] : e.kind === "calc" ? String(e.answer).replace(".", ",") : e.kind === "match" ? true : e.answer;
      expect(isCorrect(e, good), e.id).toBe(true);
    }
    const first = ex(lessons[0].exercises[0].id);
    expect(isCorrect(first, 99)).toBe(false);
  });

  it("barajado estable y nunca igual al original en «ordena»", () => {
    const a = ["1", "2", "3", "4"];
    expect(seededShuffle(a, "x")).toEqual(seededShuffle(a, "x"));
    for (const s of ["a", "b", "c", "d", "e", "f", "g"]) expect(shuffleNotSame(a, s)).not.toEqual(a);
    expect([...shuffleNotSame(a, "a")].sort()).toEqual(a);
  });
});

describe("vidas", () => {
  const T0 = new Date("2026-12-16T10:00:00Z");
  const at = (h: number) => new Date(T0.getTime() + h * 3600_000);
  it("llenas por defecto y en filas sin datos", () => {
    expect(normalizeProgress(null)).toMatchObject({ hearts: 5, heartsAt: null });
    expect(normalizeProgress({ hearts: 9, hearts_at: "basura" })).toMatchObject({ hearts: 5, heartsAt: null });
    expect(heartsNow({ hearts: 5, at: T0.toISOString() }, T0)).toEqual({ hearts: 5, at: null });
  });
  it("un fallo resta una y la recarga empieza ahora; nunca baja de 0", () => {
    const one = spendHeart({ hearts: 5, at: null }, T0);
    expect(one).toEqual({ hearts: 4, at: T0.toISOString() });
    let s = one;
    for (let i = 0; i < 10; i++) s = spendHeart(s, T0);
    expect(s.hearts).toBe(0);
    expect(s.at).toBe(T0.toISOString());
  });
  it("se recarga 1 cada 5 h enteras, conserva el tiempo sobrante y tope 5", () => {
    const s = { hearts: 0, at: T0.toISOString() };
    expect(heartsNow(s, at(4.99)).hearts).toBe(0);
    expect(heartsNow(s, at(5))).toEqual({ hearts: 1, at: at(5).toISOString() });
    expect(heartsNow(s, at(12))).toEqual({ hearts: 2, at: at(10).toISOString() });
    expect(heartsNow(s, at(1000))).toEqual({ hearts: 5, at: null });
    // Fallar a mitad de una recarga no la reinicia.
    expect(spendHeart({ hearts: 3, at: T0.toISOString() }, at(2))).toEqual({ hearts: 2, at: T0.toISOString() });
  });
  it("una fecha en el futuro (reloj adelantado) cuenta desde ahora", () => {
    expect(heartsNow({ hearts: 2, at: at(30).toISOString() }, T0)).toEqual({ hearts: 2, at: T0.toISOString() });
  });
  it("ganar una (repaso sin fallos): tope 5 y al llenarse se para la recarga", () => {
    expect(gainHeart({ hearts: 0, at: T0.toISOString() }, at(1))).toEqual({ hearts: 1, at: T0.toISOString() });
    expect(gainHeart({ hearts: 4, at: T0.toISOString() }, at(1))).toEqual({ hearts: 5, at: null });
    expect(gainHeart({ hearts: 5, at: null }, at(1))).toEqual({ hearts: 5, at: null });
  });
  it("vista: cuenta atrás con la hora del servidor; ilimitadas sin cuenta atrás y siempre se puede jugar", () => {
    const v = heartsInfo({ hearts: 0, at: T0.toISOString() }, at(3.5), false);
    expect(v).toEqual({ unlimited: false, hearts: 0, max: 5, msToNext: 1.5 * 3600_000 });
    expect(canPlay(v)).toBe(false);
    const u = heartsInfo({ hearts: 0, at: T0.toISOString() }, at(3.5), true);
    expect(u).toEqual({ unlimited: true, hearts: 5, max: 5, msToNext: null });
    expect(canPlay(u)).toBe(true);
    expect(heartsInfo({ hearts: 5, at: null }, T0, false).msToNext).toBeNull();
  });
  it("cuenta atrás legible", () => {
    expect(formatWait(0)).toBe("ya");
    expect(formatWait(30_000)).toBe("1 min");
    expect(formatWait(3600_000)).toBe("1 h");
    expect(formatWait((3 * 60 + 12) * 60_000)).toBe("3 h 12 min");
    expect(formatWait(HEART_REFILL_MS)).toBe("5 h");
  });
  it("corrección del servidor (incluido emparejar por pares intentados)", () => {
    const m = { id: "x-1", kind: "match" as const, prompt: "", explain: "", pairs: [["a", "1"], ["b", "2"]] as [string, string][] };
    expect(gradeAnswer(m, [])).toBe(true);
    expect(gradeAnswer(m, [["a", "1"]])).toBe(true);
    expect(gradeAnswer(m, [["a", "2"]])).toBe(false);
    const c = { id: "x-2", kind: "choice" as const, prompt: "", explain: "", options: ["a", "b"], answer: 1 };
    expect(gradeAnswer(c, 1)).toBe(true);
    expect(gradeAnswer(c, 0)).toBe(false);
  });
  it("ilimitadas con un plan de pago (Básico o más), no en Gratis", () => {
    expect(can("free", "unlimitedHearts")).toBe(false);
    expect(can("basico", "unlimitedHearts")).toBe(true);
    expect(can("max", "unlimitedHearts")).toBe(true);
  });
});
