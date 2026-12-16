import Link from "next/link";
import { ChevronRight, PenLine, Sparkles } from "lucide-react";
import { SearchButton } from "@/components/search/search-button";
import { sectionIcon } from "@/components/layout/nav-items";
import { getContext } from "@/lib/context";
import { listBusinesses } from "@/lib/data";
import { moreFor } from "@/lib/features";
import { getFeatures } from "@/lib/features-server";
import { getUiPrefs } from "@/lib/home/prefs";

export const metadata = { title: "Más" };

/**
 * «Más» en rejilla (pantallas-a/047): tu ficha arriba, todo lo que no está en la barra inferior como iconos de cristal en
 * cuatro columnas (brotan en cascada, animaciones-a/034) y, para el dueño, «Conectar Claude». «Barra» abre Ajustes →
 * Apariencia y menú, donde se elige la barra.
 */
export default async function MasPage() {
  const [{ tabs }, features, { displayName, email }, businesses] = await Promise.all([getUiPrefs(), getFeatures(), getContext(), listBusinesses().catch(() => [])]);
  const name = displayName?.trim() || email?.split("@")[0] || "Tu cuenta";
  const real = businesses.filter((b) => !b.is_general).length;
  const sections = moreFor(tabs, features);
  return (
    <>
      <header className="mb-5 flex items-end justify-between gap-3">
        <h1 className="font-display text-[2.25rem] leading-none md:text-[2.75rem]">Más</h1>
        <div className="flex items-center gap-2">
          <SearchButton />
          <Link href="/ajustes#apariencia" className="press flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-surface px-4 text-sm font-semibold">
            <PenLine className="size-4" aria-hidden />Barra
          </Link>
        </div>
      </header>

      <Link href="/ajustes#cuenta" className="press mb-6 flex min-h-16 items-center gap-3 rounded-[22px] border border-border bg-surface p-3.5">
        <span className="key-primary flex size-12 shrink-0 items-center justify-center rounded-full text-lg font-semibold" aria-hidden>{name.charAt(0).toUpperCase()}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold">{name}</span>
          <span className="block truncate text-sm text-muted">Espacio personal · {real} {real === 1 ? "negocio" : "negocios"}</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
      </Link>

      <h2 className="mb-3 text-xl font-semibold">Secciones</h2>
      <ul className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5 md:grid-cols-6">
        {sections.map((s, i) => {
          const Icon = sectionIcon(s);
          return (
            <li key={s.key} className="anim-sprout" style={{ "--i": i } as React.CSSProperties}>
              <Link href={s.href} title={s.long} data-tour={`nav:${s.href}`} className="press flex flex-col items-center gap-1.5 rounded-2xl py-1 text-center">
                <span className="flex size-[3.75rem] items-center justify-center rounded-[18px] border border-border bg-surface text-[var(--accent-text)]">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="w-full truncate text-[13px] font-medium">{s.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      {!features.claude && (
        <Link href="/ajustes#ia" className="press mt-7 flex min-h-16 items-center gap-3 rounded-[22px] border border-border bg-surface p-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-fill text-[var(--accent-text)]" aria-hidden><Sparkles className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">Conectar tu IA</span>
            <span className="block truncate text-sm text-muted">Claude o ChatGPT apuntan por ti</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </Link>
      )}
      {features.claude && (
        <Link href="/ajustes#claude" className="press mt-7 flex min-h-16 items-center gap-3 rounded-[22px] border border-border bg-surface p-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-fill text-[var(--accent-text)]" aria-hidden><Sparkles className="size-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">Conectar Claude</span>
            <span className="block truncate text-sm text-muted">Pregúntale por tus negocios</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </Link>
      )}
    </>
  );
}
