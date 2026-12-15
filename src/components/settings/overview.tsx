import { Bell, ChevronRight, KeyRound, Palette, Plus, User, Zap } from "lucide-react";
import Link from "next/link";

/**
 * Cabecera de Ajustes (pantallas-b/091, 092 y 093), simplificada el 16/12: perfil en una fila, los cinco bloques con un
 * resumen de cómo están (el índice: enlaces a las anclas de siempre, #cuenta, #avisos…) y tus negocios. Cada dato sale una vez.
 */

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="key-primary flex size-14 shrink-0 items-center justify-center rounded-full font-display text-2xl text-white ring-4 ring-white/60 dark:ring-white/15">
      {(name.trim()[0] ?? "?").toUpperCase()}
    </span>
  );
}

/** Perfil (092) en una fila: inicial, nombre y correo. Sin cifras ni filas que repitan lo que ya dicen los bloques. */
export function ProfileCard({ name, subtitle }: { name: string; subtitle: string }) {
  return (
    <section aria-label="Tu perfil" className="flex items-center gap-3.5">
      <Avatar name={name} />
      <div className="min-w-0">
        <h2 className="truncate font-display text-[1.625rem] leading-tight">{name}</h2>
        <p className="truncate text-sm text-muted">{subtitle}</p>
      </div>
    </section>
  );
}

export type BizRow = { id: string; name: string; color: string; line: string; general: boolean };

/** Tus negocios (091): ficha de color con la inicial, el nombre y su tipo; «Nuevo negocio» al final. */
export function BusinessList({ businesses }: { businesses: BizRow[] }) {
  return (
    <section aria-labelledby="aj-biz" className="flex flex-col gap-2">
      <h2 id="aj-biz" className="px-1 text-xs font-medium text-muted">Tus negocios</h2>
      <ul className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-2">
        {businesses.map((b) => (
          <li key={b.id}>
            <Link href={`/negocios/${b.id}`} className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 hover:bg-fill">
              <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl font-display text-lg text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]"
                style={{ background: `linear-gradient(160deg, color-mix(in oklab, ${b.color} 70%, white), color-mix(in oklab, ${b.color} 85%, black))` }}>{(b.name.trim()[0] ?? "?").toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{b.name}</span>
                {b.line && <span className="block truncate text-[13px] text-muted">{b.line}</span>}
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
        {businesses.length > 0 && <li aria-hidden className="mx-2 my-1 border-t border-border" />}
        <li>
          <Link href="/negocios" className="flex min-h-12 items-center gap-3 rounded-xl px-2 py-2 font-semibold text-accent hover:bg-fill">
            <span className="flex size-11 items-center justify-center"><Plus className="size-5" aria-hidden /></span>
            Nuevo negocio
          </Link>
        </li>
      </ul>
    </section>
  );
}

const BLOCK_ICON = { cuenta: User, avisos: Bell, apariencia: Palette, funciones: Zap, avanzado: KeyRound } as const;
export type Block = { id: keyof typeof BLOCK_ICON; label: string; summary: string };

/** Los cinco bloques (093): icono en su cuadro, nombre y un resumen del estado; llevan a su sección. Es el índice de Ajustes. */
export function BlockIndex({ blocks }: { blocks: Block[] }) {
  return (
    <nav aria-label="Secciones de Ajustes">
      <ul className="flex flex-col gap-2.5">
        {blocks.map((b) => {
          const Icon = BLOCK_ICON[b.id];
          return (
            <li key={b.id}>
              <a href={`#${b.id}`} className="flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-surface p-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-fill text-accent"><Icon className="size-5" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{b.label}</span>
                  <span className="block truncate text-[13px] text-muted">{b.summary}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
