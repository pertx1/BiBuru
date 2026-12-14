import "server-only";
import { z } from "zod";
import { KIND_IDS, MODULE_IDS, PROFILE_COLORS, STAGE_IDS, STATEMENT_IDS, USE_CASE_IDS, type Kind, type ModuleId, type StatementId, type UseCase } from "./catalog";
import { STEPS } from "./plan";

const name = z.string().trim().max(80);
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
  }).nullable(),
  goal: z.number().int().min(0).max(10_000_000).nullable(),
  digestTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora no válida"),
});

/** Progreso a medias: todo opcional (se guarda en cada «Continuar»). */
export const progressSchema = z.object({
  step: z.enum(STEPS),
  answers: z.object({ name: name.optional(), useCases: answersSchema.shape.useCases.optional(), stage: answersSchema.shape.stage.optional(), statements: statements.optional() }),
});
