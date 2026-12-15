import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { ownerEmailList } from "@/lib/owner";

let cached: { at: number; key: string; ids: Set<string> } | null = null;
const TTL_MS = 10 * 60_000;

/**
 * Ids de las cuentas del dueño, para el servidor sin sesión (crons y rutas con clave). `null` = todas (no hay lista).
 * Se recuerda 10 min. Si la base de datos falla, se lanza: quien llama decide (los crons no hacen nada).
 */
export async function ownerUserIds(admin: AdminClient): Promise<Set<string> | null> {
  const emails = ownerEmailList();
  if (!emails) return null;
  const key = emails.join(",");
  if (cached && cached.key === key && Date.now() - cached.at < TTL_MS) return cached.ids;
  const { data, error } = await admin.rpc("owner_user_ids", { p_emails: emails });
  if (error) throw new Error(`owner_user_ids: ${error.message}`);
  const ids = new Set((data ?? []) as string[]);
  cached = { at: Date.now(), key, ids };
  return ids;
}

/** ¿Esta cuenta (por id) es del dueño? Si no se puede comprobar, no (fallo seguro: la función queda apagada). */
export async function isOwnerUserId(admin: AdminClient, userId: string): Promise<boolean> {
  try {
    const ids = await ownerUserIds(admin);
    return ids === null || ids.has(userId);
  } catch (e) {
    console.error("[owner]", e instanceof Error ? e.message : e);
    return false;
  }
}
