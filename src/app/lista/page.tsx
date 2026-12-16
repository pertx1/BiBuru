import Link from "next/link";
import { ArrowRight, BadgePercent, Rocket, Users } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { landingMetadata } from "@/components/landing/piece-page";
import { Container, ctaPrimary, Kicker, MiniCards, signupHref } from "@/components/landing/ui";
import { LaunchCountdown } from "@/components/launch/countdown";
import { RefCapture } from "@/components/launch/ref-capture";
import { WaitlistForm, WaitResult } from "@/components/launch/waitlist-form";
import { FOUNDER } from "@/lib/billing/plans";
import { normalizeWaitCode, WAITLIST_JUMP } from "@/lib/launch/phase";
import { getLaunch, waitlistStatus, type WaitStatus } from "@/lib/launch/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = landingMetadata({
  title: "Lista de espera · BiBuru",
  description: `Apúntate a la lista de biburu y consigue prioridad para el precio fundador: −${FOUNDER.percentOff} % el primer año. Invita y sube puestos.`,
  path: "/lista",
});

type SP = Promise<{ ref?: string; yo?: string }>;

/**
 * Lista de espera del lanzamiento (pública). Con `?yo=<código>` enseña tu puesto y el botón para invitar; con `?ref=<código>`
 * (enlace de quien invita) el formulario lo apunta a su favor. Ya lanzado: lleva a crear la cuenta y a los precios.
 */
export default async function ListaPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const ref = normalizeWaitCode(sp.ref);
  const yo = normalizeWaitCode(sp.yo);
  const launch = await getLaunch();
  let mine: WaitStatus | null = null;
  if (yo) {
    try { mine = await waitlistStatus(createAdminClient(), { code: yo }); } catch (e) { console.error("[lista]", e instanceof Error ? e.message : e); }
  }
  const live = launch.phase === "live";
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader campaign="lista" strip={false} />
      <RefCapture />
      <main>
        <Container id="lp-hero" className="grid items-start gap-10 pb-12 pt-8 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-14 md:py-14">
          <div className="min-w-0">
            <Kicker><Rocket className="size-4" strokeWidth={1.75} aria-hidden />Lista de espera</Kicker>
            <h1 className="max-w-[15ch] font-display text-[2.75rem] leading-[1] sm:text-[4rem]">
              {live ? "Ya hemos lanzado." : <LaunchCountdown launchAt={launch.launchAt} />}
            </h1>
            <p className="mt-5 max-w-[40ch] text-xl text-muted">
              {live
                ? "Los planes de pago ya están abiertos. Si estabas en la lista y entre los primeros, tienes prioridad para el precio fundador."
                : `Gana dinero en redes, aunque empieces hoy. Apúntate y consigue prioridad para el precio fundador: −${FOUNDER.percentOff} % el primer año.`}
            </p>
            {launch.signups !== null && !live && (
              <p className="mt-4 inline-flex items-center gap-2 text-base font-medium"><Users className="size-4 text-[var(--accent-text)]" strokeWidth={1.75} aria-hidden />{launch.signups.toLocaleString("es-ES")} personas ya en la lista</p>
            )}
            {live && (
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link href={signupHref("lista", "lanzado")} className={ctaPrimary}>Crear cuenta gratis <ArrowRight className="size-4" aria-hidden /></Link>
                <Link href="/precios" className="press inline-flex min-h-12 items-center justify-center rounded-full border border-border bg-surface px-6 text-base font-semibold">Ver precios</Link>
              </div>
            )}
          </div>
          <div className="min-w-0">
            {mine ? <WaitResult status={mine} /> : !live && <WaitlistForm defaultRef={ref} />}
            {yo && !mine && <p className="mt-3 text-sm text-muted">No encontramos ese enlace. Apúntate con tu correo y te damos uno nuevo.</p>}
          </div>
        </Container>

        {!live && (
          <Container className="py-10 md:py-16">
            <h2 className="max-w-[20ch] font-display text-[2.125rem] leading-[1.04] md:text-[3rem]" data-reveal="">Cómo funciona.</h2>
            <div className="mt-8">
              <MiniCards items={[
                { icon: <Rocket />, title: "Ya puedes usarla gratis", text: "No hace falta esperar: crea tu cuenta y usa el plan Gratis desde hoy. La lista es para los planes de pago." },
                { icon: <BadgePercent />, title: "Precio fundador", text: `−${FOUNDER.percentOff} % el primer año con pago anual, para las ${FOUNDER.seats} primeras plazas. Las 72 primeras horas, solo para los ${FOUNDER.seats} primeros de la lista.` },
                { icon: <Users />, title: "Invita y sube", text: `Cada persona que se apunte con tu enlace te adelanta ${WAITLIST_JUMP} puestos.` },
              ]} />
            </div>
          </Container>
        )}
      </main>
      <SiteFooter campaign="lista" line="Tus pedidos, tu contenido y tu dinero en un sitio." sub="Crea tu cuenta gratis hoy y apúntate a la lista para el precio fundador." />
    </div>
  );
}
