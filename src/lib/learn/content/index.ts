/**
 * Catálogo de cursos de Aprender (puro, sin Zod). El tronco común va primero; luego uno por familia del onboarding.
 * Ojo: importar esto mete TODO el texto en el paquete. En componentes de cliente pasa solo la lección por props.
 */
import type { Kind, KindFamily } from "@/lib/onboarding/catalog";
import { KINDS } from "@/lib/onboarding/catalog";
import type { Course, Exercise, Lesson, Unit } from "../types";
import { BASE_COURSE } from "./base";
import { CREATOR_COURSE } from "./creator";
import { SERVICES_COURSE } from "./services";
import { SHOP_COURSE } from "./shop";

export const COURSES: Course[] = [BASE_COURSE, SHOP_COURSE, SERVICES_COURSE, CREATOR_COURSE];
export const COURSE_BY_ID = new Map(COURSES.map((c) => [c.id, c]));

export type LessonRef = { course: Course; unit: Unit; lesson: Lesson; /** posición en el curso (0 = primera) */ index: number; unitIndex: number };

export const LESSON_INDEX = new Map<string, LessonRef>();
export const EXERCISE_BY_ID = new Map<string, { exercise: Exercise; lessonId: string }>();
for (const course of COURSES) {
  let index = 0;
  course.units.forEach((unit, unitIndex) => {
    for (const lesson of unit.lessons) {
      LESSON_INDEX.set(lesson.id, { course, unit, lesson, index: index++, unitIndex });
      for (const exercise of lesson.exercises) EXERCISE_BY_ID.set(exercise.id, { exercise, lessonId: lesson.id });
    }
  });
}

export const courseLessons = (c: Course): Lesson[] => c.units.flatMap((u) => u.lessons);

/** Curso recomendado según el tipo del negocio principal (sin negocio o sin tipo: el tronco común). */
export function recommendedCourse(kind: Kind | null): Course {
  if (!kind) return BASE_COURSE;
  const byKind = COURSES.find((c) => c.kinds?.includes(kind));
  if (byKind) return byKind;
  const family: KindFamily | undefined = KINDS.find((k) => k.id === kind)?.family;
  return COURSES.find((c) => c.family === family) ?? BASE_COURSE;
}
