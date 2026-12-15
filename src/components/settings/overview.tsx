import { Bell, ChevronRight, KeyRound, Link2, Palette, Plus, Smartphone, Sparkles, User, Users, Zap } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Cabecera de Ajustes (pantallas-b/091, 092 y 093): perfil con tres cifras de constancia y accesos a lo personal,
 * tus negocios con su estado en una línea, y los cinco bloques con un resumen de cómo están. Todo son enlaces a las
 * secciones de la misma página (las anclas de siempre: #cuenta, #avisos, #claude, #widgets…).
 */

export function Avatar({ name, size = "lg" }: { name: string; size?: "lg" | "md" }) {
  return (
    <span aria-hidden className={cn("key-primary flex shrink-0 items-center justify-center rounded-full font-display text-white ring-4 ring-white/60 dark:ring-white/15",
      size === "lg" ? "size-24 text-5xl" : "size-12 text-xl")}>{(name.trim()[0] ?? "?").toUpperCase()}</span>
  );
}

export type ProfileRow = { href?: string; icon: "users" | "ai" | "claude" | "widgets"; label: string; value: string };
const ROW_ICON = { users: Users, ai: Sparkles, claude: Link2, widgets: Smartphone } as const;

export function ProfileCard({ name, subtitle, stats, rows }: {
  name: string; subtitle: string; stats: { value: string; label: string }[]; rows: ProfileRow[];
}) {
  return (
    <section aria-label="Tu perfil" className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-2 text-center">
        <Avatar name={name} />
        <h2 className="mt-1 font-display text-[2rem] leading-none">{name}</h2>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      <dl className="grid grid-cols-3 gap-2.5">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse items-center gap-1 rounded-2xl border border-border bg-surface px-2 py-3 text-center">
            <dt className="text-[12px] leading-tight text-muted">{s.label}</dt>
            <dd className="num text-xl font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
      <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
        {rows.map((r) => {
          const Icon = ROW_ICON[r.icon];
          const body = (
            <>
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 font-medium">{r.label}</span>
              <span className="num shrink-0 truncate text-sm text-muted">{r.value}</span>
              {r.href && <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />}
            </>
          );
          return (
            <li key={r.label}>
              {r.href ? <a href={r.href} className="flex min-h-14 items-center gap-3 py-2">{body}</a> : <div className="flex min-h-14 items-center gap-3 py-2">{body}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export type BizRow = { id: string; name: string; color: string; line: string; general: boolean };

/** Tus negocios (091): ficha de color con la inicial, el nombre y su estado en una línea; «Nuevo negocio» al final. */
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
                <span className="block truncate text-[13px] text-muted">{b.line}</span>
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

/** Los cinco bloques (093): icono en su cuadro, nombre y un resumen del estado; llevan a su sección. */
export function BlockIndex({ blocks, shortcuts }: { blocks: Block[]; shortcuts: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Secciones de Ajustes" className="flex flex-col gap-3">
      {shortcuts.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Atajos">
          {shortcuts.map((s) => (
            <li key={s.href}><a href={s.href} className="inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-sm font-medium md:min-h-9"><span className="text-muted" aria-hidden>#</span>{s.label}</a></li>
          ))}
        </ul>
      )}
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
