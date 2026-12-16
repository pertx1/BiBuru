import "server-only";
import type { AdminClient } from "@/lib/supabase/admin";

/** Dar de baja (o volver a apuntar) un correo para los correos de marketing. Idempotente. */
export async function setUnsubscribed(admin: AdminClient, email: string, unsubscribed: boolean): Promise<boolean> {
  const e = email.trim().toLowerCase();
  const { error } = unsubscribed
    ? await admin.from("email_suppressions").upsert({ email: e, reason: "unsubscribe" }, { onConflict: "email", ignoreDuplicates: true })
    : await admin.from("email_suppressions").delete().eq("email", e).eq("reason", "unsubscribe");
  if (error) { console.error("[correo] baja:", error.message); return false; }
  // Lo que estaba en cola de marketing para ese correo ya no sale.
  if (unsubscribed) await admin.from("email_log").update({ status: "skipped", error: "baja" }).eq("to_email", e).eq("category", "marketing").eq("status", "queued");
  return true;
}

export async function isUnsubscribed(admin: AdminClient, email: string): Promise<boolean> {
  const { data } = await admin.from("email_suppressions").select("email").eq("email", email.trim().toLowerCase()).maybeSingle();
  return !!data;
}
