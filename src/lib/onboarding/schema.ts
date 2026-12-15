import "server-only";
import { z } from "zod";
import {
  AGE_RANGE_IDS, APPAREL_MODE_IDS, GOAL_NETWORK_IDS, HEARD_FROM_IDS, HEARD_OTHER_MAX, KIND_IDS, MODULE_IDS, PROFILE_COLORS, STAGE_IDS, START_IDS, STATEMENT_IDS, USE_CASE_IDS,
  type AgeRange, type ApparelMode, type GoalNetwork, type HeardFrom, type Kind, type ModuleId, type StartPoint, type StatementId, type UseCase,
} from "./catalog";
import { STEPS } from "./plan";

const name = z.string().trim().max(80);
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida");
const ageRange = z.enum(AGE_RANGE_IDS as [AgeRange, ...AgeRange[]]).nullable();
const heardFrom = z.enum(HEARD_FROM_IDS as [HeardFrom, ...HeardFrom[]]).nullable();
const heardFromOther = z.string().trim().max(HEARD_OTHER_MAX).nullable();
// «¿Ya vendes, ya creas o empiezas de cero?» (se guarda en el jsonb `profiles.onboarding`).
const start = z.enum(START_IDS as [StartPoint, ...StartPoint[]]).nullable();
const statements = z.partialRecord(z.enum(STATEMENT_IDS as [StatementId, ...StatementId[]]), z.boolean());

export const answersSchema = z.object({
  name: name.min(1, "Dinos cómo te llamas"),
  useCases: z.array(z.enum(USE_CASE_IDS as [UseCase, ...UseCase[]])).max(5),
  stage: z.enum(STAGE_IDS as [string, ...string[]]).nullable(),
  statements,
  business: z.object({
    name: z.string().trim().min(1, "Ponle nombre").max(60),
    kind: z.enum(KIND_IDS as [Kind, ...Kind[]]).nullable(),
    color: z.enum(PROFILE_COLORS),
    modules: z.array(z.enum(MODULE_IDS as [ModuleId, ...ModuleId[]])).max(7),
    apparelMode: z.enum(APPAREL_MODE_IDS as [ApparelMode, ...ApparelMode[]]).nullable().optional(),
  }).nullable(),
  goal: z.number().int().min(0).max(10_000_000).nullable(),
  digestTime: hhmm,
  // Lo que se añadió con el rediseño (15/12): opcional para no romper pestañas abiertas con la versión anterior.
  goalNetwork: z.enum(GOAL_NETWORK_IDS as [GoalNetwork, ...GoalNetwork[]]).nullable().optional(),
  alerts: z.object({ digest: z.boolean(), tasks: z.boolean(), overdue: z.boolean(), social: z.boolean() }).optional(),
  quiet: z.object({ start: hhmm, end: hhmm }).nullable().optional(),
  // Días sin avisos no urgentes (0 = domingo); [] o ausente = todos los días.
  quietDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  letter: z.string().trim().max(1000).nullable().optional(),
  pledged: z.boolean().optional(),
  // Racha (16/12): «Sin rachas, gracias» = false → aviso de racha apagado.
  streak: z.boolean().optional(),
  // Preguntas del 16/12 (se pueden saltar): edad y por dónde nos conoció.
  ageRange: ageRange.optional(),
  heardFrom: heardFrom.optional(),
  heardFromOther: heardFromOther.optional(),
  start: start.optional(),
});

/** Progreso a medias: todo opcional (se guarda en cada «Continuar»). */
export const progressSchema = z.object({
  step: z.enum(STEPS),
  answers: z.object({ name: name.optional(), useCases: answersSchema.shape.useCases.optional(), stage: answersSchema.shape.stage.optional(), statements: statements.optional(),
    ageRange: ageRange.optional(), heardFrom: heardFrom.optional(), heardFromOther: heardFromOther.optional(), start: start.optional() }),
});
