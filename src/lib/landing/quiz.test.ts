import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KINDS } from "@/lib/onboarding/catalog";
import { ROUTE_BY_ID } from "@/lib/ruta/catalog";
import { MISSION_BY_ID } from "@/lib/ruta/missions";
import { isComplete, parseResult, pickResult, QUESTIONS, RESULT_COPY, RESULT_KINDS, resultHref, scoreAnswers, type Answers } from "./quiz";
import { quizResult } from "./result";

const all = (pick: (q: (typeof QUESTIONS)[number]) => string): Answers => Object.fromEntries(QUESTIONS.map((q) => [q.id, pick(q)]));

describe("preguntas", () => {
  it("entre 5 y 6, con ids únicos y opciones únicas; no preguntan la edad", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(5);
    expect(QUESTIONS.length).toBeLessThanOrEqual(6);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(QUESTIONS.length);
    for (const q of QUESTIONS) {
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.options.map((o) => o.id)).size).toBe(q.options.length);
      expect(`${q.title} ${q.hint ?? ""}`).not.toMatch(/edad|años/i);
    }
  });
  it("solo puntúan tipos del resultado", () => {
    for (const q of QUESTIONS) for (const o of q.options) for (const k of Object.keys(o.score)) expect(RESULT_KINDS).toContain(k);
  });
  it("cada tipo puede salir con alguna combinación", () => {
    const reached = new Set<string>();
    const walk = (i: number, acc: Answers) => {
      if (i === QUESTIONS.length) { reached.add(pickResult(acc)); return; }
      for (const o of QUESTIONS[i].options) walk(i + 1, { ...acc, [QUESTIONS[i].id]: o.id });
    };
    walk(0, {});
    expect([...reached].sort()).toEqual([...RESULT_KINDS].sort());
  });
});

describe("puntuación", () => {
  it("suma los puntos de cada respuesta e ignora lo que no existe", () => {
    const s = scoreAnswers({ skill: "eye", what: "things", nope: "x", time: "inventada" });
    expect(s.resale).toBe(5);
    expect(s.custom_apparel).toBe(3);
  });
  it("respuestas claras dan el tipo esperado", () => {
    expect(pickResult({ skill: "eye", what: "things", time: "low", money: "zero", camera: "no", drive: "fast" })).toBe("resale");
    expect(pickResult({ skill: "talk", what: "content", time: "high", money: "zero", camera: "yes", drive: "grow" })).toBe("creator");
    expect(pickResult({ skill: "camera", what: "services", time: "high", money: "some", camera: "no", drive: "brands" })).toBe("photo_video");
    expect(pickResult({ skill: "design", what: "things", time: "low", money: "little", camera: "maybe", drive: "grow" })).toBe("digital");
    expect(pickResult({ skill: "hands", what: "things", time: "mid", money: "little", camera: "maybe", drive: "style" })).toBe("custom_made");
  });
  it("empate o nada contestado → el primero de la lista (estable)", () => {
    expect(pickResult({})).toBe(RESULT_KINDS[0]);
  });
  it("isComplete pide todas las preguntas con opciones válidas", () => {
    expect(isComplete(all((q) => q.options[0].id))).toBe(true);
    expect(isComplete({ ...all((q) => q.options[0].id), skill: "x" })).toBe(false);
    expect(isComplete({})).toBe(false);
  });
});

describe("URL", () => {
  it("parseResult solo acepta tipos del test", () => {
    expect(parseResult("resale")).toBe("resale");
    expect(parseResult(["ugc", "creator"])).toBe("ugc");
    expect(parseResult("local_shop")).toBeNull();
    expect(parseResult("")).toBeNull();
    expect(parseResult(undefined)).toBeNull();
    expect(resultHref("digital")).toBe("/test?r=digital");
  });
});

describe("resultado", () => {
  it("cada tipo existe en el catálogo del onboarding y su nombre coincide", () => {
    for (const k of RESULT_KINDS) expect(KINDS.find((x) => x.id === k)?.label).toBe(RESULT_COPY[k].name);
  });
  it("ruta de alguien que empieza y 3 misiones reales, sin «Empieza tu ruta»", () => {
    for (const k of RESULT_KINDS) {
      const r = quizResult(k);
      expect(ROUTE_BY_ID.has(r.route.id)).toBe(true);
      expect(r.route.id).not.toBe("numeros-claros");
      expect(r.missions).toHaveLength(3);
      for (const m of r.missions) { expect(MISSION_BY_ID.has(m.id)).toBe(true); expect(m.id).not.toBe("start"); }
    }
    expect(quizResult("resale").route.id).toBe("primera-venta");
    expect(quizResult("services").route.id).toBe("primer-cliente");
    expect(quizResult("creator").route.id).toBe("mil-seguidores");
    expect(quizResult("ugc").route.id).toBe("mil-seguidores");
  });
  it("el test del navegador no importa Zod ni las misiones", () => {
    const src = readFileSync(new URL("./quiz.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/from "zod"|ruta\/missions|ruta\/catalog|\.\/result/);
    expect(src).toMatch(/import type \{ Kind \}/);
  });
});
