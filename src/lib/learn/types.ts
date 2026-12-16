/**
 * Aprender: tipos del contenido (puro, sin Zod: lo usa el cliente). Ver `content/*.ts`.
 * Ids de ejercicio = `<lección>-<n>` (n desde 1, en orden): NO reordenar ejercicios de una lección ya publicada
 * (el repaso espaciado guarda esos ids); los nuevos se añaden al final.
 */
import type { Kind, KindFamily } from "@/lib/onboarding/catalog";

export type ExerciseKind = "choice" | "truefalse" | "order" | "match" | "fill" | "scenario" | "calc";

type Base = { id: string; explain: string };
/** Elige la respuesta. */
export type ChoiceEx = Base & { kind: "choice"; prompt: string; options: string[]; answer: number };
/** Verdadero o falso. */
export type TrueFalseEx = Base & { kind: "truefalse"; statement: string; answer: boolean };
/** Ordena los pasos (`steps` en el orden correcto; se barajan al mostrarlos). */
export type OrderEx = Base & { kind: "order"; prompt: string; steps: string[] };
/** Empareja conceptos (`pairs`: izquierda → derecha). */
export type MatchEx = Base & { kind: "match"; prompt: string; pairs: [string, string][] };
/** Completa la frase: `before ___ after`, con opciones. */
export type FillEx = Base & { kind: "fill"; before: string; after: string; options: string[]; answer: number };
/** «¿Qué harías?»: un escenario y varias opciones. */
export type ScenarioEx = Base & { kind: "scenario"; scenario: string; question: string; options: string[]; answer: number };
/** Cálculo sencillo (margen, precio…). `answer` en la unidad; `tolerance` absoluta (por defecto 0,01). */
export type CalcEx = Base & { kind: "calc"; prompt: string; unit: "€" | "%" | ""; answer: number; tolerance?: number; hint?: string };

export type Exercise = ChoiceEx | TrueFalseEx | OrderEx | MatchEx | FillEx | ScenarioEx | CalcEx;

export type Lesson = { id: string; title: string; exercises: Exercise[] };
export type Unit = { id: string; title: string; summary: string; lessons: Lesson[] };
export type Course = {
  id: string; title: string; short: string; description: string;
  /** Familia del onboarding (null = tronco común, para todos). */
  family: KindFamily | null;
  /** Tipos de negocio para los que se recomienda (además de la familia). */
  kinds?: Kind[];
  units: Unit[];
};
