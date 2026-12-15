/**
 * Resultado del test (/test?r=<tipo>): el tipo de negocio, la ruta que le tocaría en BiBuru (`routeFor`, como alguien que
 * empieza: etapa «idea» y con negocio) y sus 3 primeras misiones. Solo lo usa la página del servidor: así las misiones
 * (un catálogo grande) no viajan al navegador con el test.
 * «Empieza tu ruta» no cuenta: se marca sola al crear la cuenta.
 */
import { KINDS } from "@/lib/onboarding/catalog";
import { resolveMission, routeFor, ROUTE_BY_ID } from "@/lib/ruta/catalog";
import { RESULT_COPY, type ResultKind } from "./quiz";

export type QuizResult = {
  kind: ResultKind;
  name: string;
  hint: string;
  pitch: string;
  start: string;
  route: { id: string; title: string; promise: string };
  missions: { id: string; title: string; why: string }[];
};

export function quizResult(kind: ResultKind): QuizResult {
  const meta = KINDS.find((k) => k.id === kind)!;
  const route = ROUTE_BY_ID.get(routeFor(kind, "idea", true))!;
  const missions = route.stages
    .flatMap((s) => s.missions)
    .filter((id) => id !== "start")
    .slice(0, 3)
    .map((id) => resolveMission(id, kind)!)
    .map((m) => ({ id: m.id, title: m.title, why: m.why }));
  const copy = RESULT_COPY[kind];
  return { kind, name: meta.label, hint: meta.hint, pitch: copy.pitch, start: copy.start, route: { id: route.id, title: route.title, promise: route.promise }, missions };
}
