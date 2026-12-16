import Link from "next/link";
import { EmptyState } from "@/components/empty/empty-state";
import { Button } from "@/components/ui/button";
import { isUnsubscribed } from "@/lib/email/suppress";
import { maskEmail, unsubscribeSecret, verifyUnsubscribeToken } from "@/lib/email/unsubscribe";
import { createAdminClient } from "@/lib/supabase/admin";
import { changeSubscription } from "./actions";

export const metadata = { title: "Darte de baja · biburu", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type SP = Promise<{ t?: string; hecho?: string; vuelta?: string; error?: string }>;

/**
 * Baja de los correos de marketing (lista de espera, cuenta atrás, novedades) con el enlace firmado del pie del correo.
 * Pública y sin sesión. Pide confirmar con un botón (los antivirus del correo abren los enlaces solos). Los avisos de tu
 * cuenta (cobros, fin de prueba, afiliados) siguen llegando.
 */
export default async function BajaPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const secret = unsubscribeSecret(process.env);
  const email = sp.t && secret ? verifyUnsubscribeToken(sp.t, secret) : null;
  let out = false;
  if (email) { try { out = await isUnsubscribed(createAdminClient(), email); } catch { /* sin base de datos: se ofrece igual */ } }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-10 text-foreground">
      <p className="mb-6 text-center font-display text-2xl font-bold text-[var(--accent-text)]"><Link href="/conoce">biburu</Link></p>
      <section className="rounded-[22px] border border-border bg-surface p-5">
        {!email || sp.error ? (
          <EmptyState size="inline" buru="think" title="Este enlace" highlight="no vale" text="Puede que esté cortado. Abre otra vez el enlace «Darte de baja» del pie del correo." />
        ) : out ? (
          <>
            <EmptyState size="inline" buru="sleep" title="Ya no te" highlight="escribiremos" text={`No recibirás más correos de la lista ni novedades en ${maskEmail(email)}. Los avisos de tu cuenta (cobros, fin de prueba) sí, porque son de tu dinero.`} />
            {sp.hecho && <p role="status" className="mt-3 text-center text-sm text-muted">Baja guardada.</p>}
            <form action={changeSubscription} className="mt-5 flex justify-center">
              <input type="hidden" name="t" value={sp.t} />
              <input type="hidden" name="on" value="0" />
              <Button type="submit" variant="secondary">Volver a recibirlos</Button>
            </form>
          </>
        ) : (
          <>
            <EmptyState size="inline" buru="breathe" title="¿Darte de" highlight="baja?" text={`Dejarás de recibir los correos de la lista de espera, la cuenta atrás y las novedades en ${maskEmail(email)}.`} />
            {sp.vuelta && <p role="status" className="mt-3 text-center text-sm text-muted">Hecho: vuelves a recibirlos.</p>}
            <form action={changeSubscription} className="mt-5 flex justify-center">
              <input type="hidden" name="t" value={sp.t} />
              <input type="hidden" name="on" value="1" />
              <Button type="submit">Darme de baja</Button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}
