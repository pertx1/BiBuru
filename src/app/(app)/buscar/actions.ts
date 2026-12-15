"use server";

import { searchKindAllowed } from "@/lib/features";
import { getFeatures } from "@/lib/features-server";
import { searchAll as search, type SearchHit } from "@/lib/notes/data";

/** Búsqueda global (notas, tareas, pedidos y gastos). Devuelve vacío ante errores: la paleta no debe romperse. */
export async function searchGlobal(q: string): Promise<SearchHit[]> {
  try {
    const [hits, f] = await Promise.all([search(String(q ?? "")), getFeatures()]);
    return hits.filter((h) => searchKindAllowed(h.kind, f));
  } catch {
    return [];
  }
}
