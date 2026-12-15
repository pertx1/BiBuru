"use client";

import { useSyncExternalStore } from "react";
import { deleteTask } from "@/app/(app)/tareas/actions";

/**
 * Borrar con «Deshacer» (animaciones-b/090) sin cambiar las acciones del servidor: la tarea se oculta al momento en todas
 * las listas y el borrado de verdad se manda cuando acaba el aviso (`UNDO_MS`). «Deshacer» solo la vuelve a enseñar.
 * Si la app se va a segundo plano antes, se borra ya (así cerrar la app no deja la tarea viva por sorpresa).
 */
export const UNDO_MS = 5000;

const pending = new Map<string, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();
let snapshot: ReadonlySet<string> = new Set();
const emit = () => { snapshot = new Set(pending.keys()); listeners.forEach((l) => l()); };

function commit(id: string, onDone?: (ok: boolean, error?: string) => void) {
  const t = pending.get(id);
  if (t === undefined) return;
  clearTimeout(t);
  pending.delete(id);
  void deleteTask(id).then((r) => { onDone?.(r.ok, r.ok ? undefined : r.error); if (!r.ok) emit(); }, () => { onDone?.(false, "No se pudo eliminar"); emit(); });
}

/** Oculta la tarea y programa el borrado. Devuelve la función para deshacer. */
export function scheduleDelete(id: string, onDone?: (ok: boolean, error?: string) => void): () => void {
  if (pending.has(id)) return () => cancelDelete(id);
  pending.set(id, setTimeout(() => commit(id, onDone), UNDO_MS));
  emit();
  return () => cancelDelete(id);
}

export function cancelDelete(id: string) {
  const t = pending.get(id);
  if (t === undefined) return;
  clearTimeout(t);
  pending.delete(id);
  emit();
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") for (const id of [...pending.keys()]) commit(id); });
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const EMPTY: ReadonlySet<string> = new Set();

/** Ids de tareas que se están borrando (para no pintarlas). */
export function usePendingDeletes(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, () => snapshot, () => EMPTY);
}
