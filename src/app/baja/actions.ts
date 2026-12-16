"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { setUnsubscribed } from "@/lib/email/suppress";
import { unsubscribeSecret, verifyUnsubscribeToken } from "@/lib/email/unsubscribe";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({ t: z.string().min(10).max(600), on: z.enum(["1", "0"]) });

/** Darse de baja (on=1) o volver a recibir los correos (on=0) con el enlace firmado del correo. Sin sesión. */
export async function changeSubscription(fd: FormData): Promise<void> {
  const p = schema.safeParse({ t: fd.get("t"), on: fd.get("on") });
  if (!p.success) redirect("/baja?error=1");
  const secret = unsubscribeSecret(process.env);
  const email = secret ? verifyUnsubscribeToken(p.data.t, secret) : null;
  if (!email) redirect("/baja?error=1");
  const ok = await setUnsubscribed(createAdminClient(), email, p.data.on === "1").catch(() => false);
  redirect(`/baja?t=${encodeURIComponent(p.data.t)}&${ok ? (p.data.on === "1" ? "hecho=1" : "vuelta=1") : "error=1"}`);
}
