"use server";

import { getContext } from "@/lib/context";
import { sendEmailNow, emailProvider } from "@/lib/email/send";
import { isOwner } from "@/lib/owner-server";
import { createAdminClient } from "@/lib/supabase/admin";

export type TestEmailResult = { ok: boolean; message: string };

/** «Enviar prueba a mi correo» (solo el dueño): un correo transaccional a su propia dirección, ya. */
export async function sendTestEmail(): Promise<TestEmailResult> {
  if (!(await isOwner())) return { ok: false, message: "Solo el dueño puede hacer esto." };
  if (!emailProvider()) return { ok: false, message: "Falta RESEND_API_KEY o EMAIL_FROM en el servidor." };
  const { email, userId } = await getContext();
  if (!email) return { ok: false, message: "Tu cuenta no tiene correo." };
  const r = await sendEmailNow(createAdminClient(), { key: `test:${userId}:${Date.now()}`, to: email, userId, kind: "test", template: "test", priority: 0 });
  if (r.sent) return { ok: true, message: "Enviado. Mira tu bandeja (y la de spam)." };
  if (r.status === "queued") return { ok: false, message: "En cola: hoy ya se llegó al tope del proveedor o falló un momento. Saldrá con el cron." };
  return { ok: false, message: "No se pudo enviar. Revisa la clave y el remitente." };
}
