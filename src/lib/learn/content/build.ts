/**
 * Constructores cortos para escribir el contenido sin repetir campos. Puro y sin Zod.
 * `lesson()` pone los ids de los ejercicios (`<lección>-<n>`): no reordenes los de una lección publicada, añade al final.
 */
import type { CalcEx, ChoiceEx, Exercise, FillEx, Lesson, MatchEx, OrderEx, ScenarioEx, TrueFalseEx, Unit } from "../types";

type NoId<T> = T extends unknown ? Omit<T, "id"> : never;
export type Draft = NoId<Exercise>;

export const ch = (prompt: string, options: string[], answer: number, explain: string): NoId<ChoiceEx> => ({ kind: "choice", prompt, options, answer, explain });
export const tf = (statement: string, answer: boolean, explain: string): NoId<TrueFalseEx> => ({ kind: "truefalse", statement, answer, explain });
export const ord = (prompt: string, steps: string[], explain: string): NoId<OrderEx> => ({ kind: "order", prompt, steps, explain });
export const mt = (prompt: string, pairs: [string, string][], explain: string): NoId<MatchEx> => ({ kind: "match", prompt, pairs, explain });
export const fill = (before: string, after: string, options: string[], answer: number, explain: string): NoId<FillEx> => ({ kind: "fill", before, after, options, answer, explain });
export const sc = (scenario: string, question: string, options: string[], answer: number, explain: string): NoId<ScenarioEx> => ({ kind: "scenario", scenario, question, options, answer, explain });
export const calc = (prompt: string, unit: CalcEx["unit"], answer: number, explain: string, extra?: { tolerance?: number; hint?: string }): NoId<CalcEx> => ({ kind: "calc", prompt, unit, answer, explain, ...extra });

export function lesson(id: string, title: string, drafts: Draft[]): Lesson {
  return { id, title, exercises: drafts.map((d, i) => ({ ...d, id: `${id}-${i + 1}` }) as Exercise) };
}
export function unit(id: string, title: string, summary: string, lessons: Lesson[]): Unit {
  return { id, title, summary, lessons };
}
