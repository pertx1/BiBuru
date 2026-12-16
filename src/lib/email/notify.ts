import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";
import { enqueueEmail, type EnqueueResult } from "./send";
import type { TemplateId } from "./templates";

/** Correo de una cuenta (auth.users) con la clave de servicio. null si no hay. */
export async function userEmail(admin: AdminClient, userId: string): Promise<string | null> {
  const { data, error } = await admin.rpc("user_email", { p_user: userId });
  if (error) { console.error("[correo] user_email:", error.message); return null; }
  return typeof data === "string" && data ? data : null;
}

/** Encola un correo para una cuenta por su id (facturación, afiliados, bienvenida). Nunca lanza. */
export async function emailUser(admin: AdminClient, userId: string, a: { key: string; kind: string; template: TemplateId; params?: Record<string, unknown>; priority?: number }): Promise<EnqueueResult> {
  try {
    const to = await userEmail(admin, userId);
    if (!to) return { status: "invalid", id: null };
    return await enqueueEmail(admin, { ...a, to, userId });
  } catch (e) {
    console.error("[correo]", a.kind, e instanceof Error ? e.message : e);
    return { status: "error", id: null };
  }
}
