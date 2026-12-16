import type { Metadata } from "next";
import Link from "next/link";
import { Buru } from "@/components/brand/buru";
import { PieceCards, SiteFooter, SiteHeader } from "@/components/landing/chrome";
import { landingMetadata } from "@/components/landing/piece-page";
import { Quiz } from "@/components/landing/quiz";
import { ShareResult } from "@/components/landing/share-result";
import { FunnelTracker } from "@/components/landing/funnel";
import { Container, ctaPrimary, Kicker, signupHref } from "@/components/landing/ui";
import { parseResult, resultHref } from "@/lib/landing/quiz";
import { quizResult, type QuizResult } from "@/lib/landing/result";

type SP = Promise<{ r?: string | string[] }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const kind = parseResult((await searchParams).r);
  if (!kind) {
    return landingMetadata({
      title: "¿Qué negocio de redes te va? · Test de BiBuru",
      description: "Seis preguntas, un minuto. Te decimos qué negocio de redes encaja contigo y por qué misiones empezar.",
      path: "/test",
    });
  }
  const r = quizResult(kind);
  return landingMetadata({ title: `Me va: ${r.name} · Test de BiBuru`, description: r.pitch, path: resultHref(kind) });
}

export default async function TestPage({ searchParams }: { searchParams: SP }) {
  const kind = parseResult((await searchParams).r);
  return (
    <div className="min-h-dvh overflow-x-clip text-foreground">
      <SiteHeader current="test" />
      <main>
        <Container>{kind ? <Result r={quizResult(kind)} /> : <Quiz />}</Container>
        {kind && <Container className="py-16"><h2 className="font-display text-[2rem] leading-[1.05] md:text-[2.75rem]">Lo que hace BiBuru.</h2><div className="mt-8"><PieceCards /></div></Container>}
      </main>
      {kind ? <SiteFooter line="Tus pedidos, tu contenido y tu dinero en un sitio." campaign="test" /> : <FunnelTracker />}
    </div>
  );
}

function Result({ r }: { r: QuizResult }) {
  return (
    <div className="grid gap-10 py-10 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:gap-16 md:py-16">
      <section className="min-w-0">
        <Buru size={112} mood="surprise" className="mb-6" />
        <Kicker>Tu resultado</Kicker>
        <h1 className="font-display text-[2.75rem] leading-[1] sm:text-[4rem]">Te va: <span className="text-accent">{r.name}</span></h1>
        <p className="mt-3 text-lg text-muted">{r.hint}</p>
        <p className="mt-6 max-w-[44ch] text-xl">{r.pitch}</p>
        <p className="mt-6 max-w-[44ch] text-lg text-muted"><span className="font-medium text-foreground">Para empezar: </span>{r.start}</p>
      </section>
      <section className="min-w-0 self-start rounded-2xl border border-border bg-surface p-5 sm:p-6" aria-labelledby="ruta-titulo">
        <p className="text-sm font-medium text-muted">Tu ruta en BiBuru</p>
        <h2 id="ruta-titulo" className="mt-1 font-display text-[1.75rem] leading-tight">{r.route.title}</h2>
        <p className="mt-2 text-muted">{r.route.promise}</p>
        <h3 className="mt-6 text-lg">Tus 3 primeras misiones</h3>
        <ol className="ruled mt-3">
          {r.missions.map((m, i) => (
            <li key={m.id} className="flex gap-4 py-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-fill font-display text-lg text-accent" aria-hidden>{i + 1}</span>
              <div className="min-w-0"><p className="font-medium">{m.title}</p><p className="mt-0.5 text-sm text-muted">{m.why}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-col gap-3">
          <Link href={signupHref("test", "resultado")} className={ctaPrimary}>Empieza esta ruta gratis</Link>
          <ShareResult path={resultHref(r.kind)} title={`Me va: ${r.name}`} text={`Según el test de BiBuru, el negocio de redes que me va es «${r.name}». ¿Y a ti?`} className="w-full" />
          <Link href="/test" className="inline-flex min-h-11 items-center justify-center font-medium text-accent">Repetir el test</Link>
        </div>
      </section>
    </div>
  );
}
