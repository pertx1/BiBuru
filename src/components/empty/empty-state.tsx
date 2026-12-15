import { Check, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Buru, type BuruMood } from "@/components/onboarding/buru";
import { cn } from "@/lib/utils";

/**
 * Estado vacío y de aviso común (pantallas-b/096–100): Buru (o un dibujo propio) sobre su sombra, título en Funnel Display
 * con una palabra en azul (`highlight`), texto corto, acción principal en cápsula azul y secundaria de cristal, y, si hace
 * falta, tarjetas debajo (`children`: «Cómo arreglarlo» con `EmptyLinks`, «Mientras tanto» con `EmptyChecks`…).
 * - `size="page"`: centrado y grande (pantalla sin nada). `size="inline"`: dentro de una sección, más compacto.
 * - `side`: Buru a la izquierda y el texto al lado (097 sin conexión, avisos dentro de una lista).
 * Sin Zod ni datos: se puede usar en componentes de servidor y de cliente.
 */
export type EmptyAction = { label: string; href?: string; onClick?: () => void; icon?: React.ReactNode };

export function EmptyState({
  title, highlight, text, buru = "breathe", art, primary, secondary, children, size = "page", side, actionsRow, className, titleAs: H = "h2",
}: {
  title: React.ReactNode; highlight?: string; text?: React.ReactNode;
  /** Ánimo de Buru, o `false` para no mostrarlo (con `art` se usa el dibujo). */
  buru?: BuruMood | false; art?: React.ReactNode;
  primary?: EmptyAction; secondary?: EmptyAction; children?: React.ReactNode;
  size?: "page" | "inline"; side?: boolean; className?: string;
  /** Las dos acciones lado a lado (la principal a la derecha), como en 025. */
  actionsRow?: boolean; titleAs?: "h1" | "h2" | "h3" | "p";
}) {
  const big = size === "page";
  const figure = art ?? (buru !== false ? (
    <div className="empty-figure" aria-hidden>
      <Buru size={side ? 64 : big ? 150 : 104} mood={buru} glow />
      {!side && <span className="empty-shadow" />}
    </div>
  ) : null);
  return (
    <div className={cn("empty-in flex", side ? "items-start gap-4 text-left" : "flex-col items-center text-center", big && !side ? "px-2 pt-2 pb-6" : "py-2", className)}>
      {figure}
      <div className={cn("flex min-w-0 flex-col", side ? "items-start" : "items-center")}>
        <H className={cn("font-display text-balance text-foreground", big ? "mt-3 text-[1.75rem] leading-tight md:text-[2rem]" : side ? "text-[1.375rem] leading-tight" : "mt-2 text-[1.375rem] leading-tight")}>
          {title}{highlight && <> <span className="text-accent">{highlight}</span></>}
        </H>
        {text && <p className={cn("mt-2 max-w-[34ch] text-pretty text-muted", big ? "text-[15px] leading-relaxed" : "text-sm")}>{text}</p>}
      </div>
      {children && <div className={cn("mt-5 flex w-full flex-col gap-3 text-left", big && "max-w-md")}>{children}</div>}
      {(primary || secondary) && (
        <div className={cn("mt-5 flex w-full gap-2.5", actionsRow ? "flex-row-reverse [&>*]:flex-1" : "flex-col", side && "hidden", !big && !actionsRow && "sm:w-auto sm:flex-row sm:justify-center", big && (actionsRow ? "max-w-md" : "max-w-sm"))}>
          {primary && <EmptyButton action={primary} main />}
          {secondary && <EmptyButton action={secondary} />}
        </div>
      )}
    </div>
  );
}

function EmptyButton({ action, main }: { action: EmptyAction; main?: boolean }) {
  const cls = main
    ? "key-primary inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-semibold md:min-h-11"
    : "inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-border bg-surface px-4 text-[15px] font-semibold md:min-h-11";
  const body = <>{action.icon}{action.label}</>;
  return action.href ? <Link href={action.href} className={cls}>{body}</Link> : <button type="button" onClick={action.onClick} className={cls}>{body}</button>;
}

/** Tarjeta con título y filas que llevan a algún sitio (098 «Cómo arreglarlo»). */
export function EmptyLinks({ title, items }: { title: string; items: { label: string; href?: string; onClick?: () => void; icon?: React.ReactNode }[] }) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-2">
      <p className="px-3 pt-2 pb-1 text-sm font-semibold">{title}</p>
      <ul className="ruled-soft">
        {items.map((it) => {
          const inner = <>{it.icon}<span className="flex-1">{it.label}</span><ChevronRight className="size-4 text-muted" aria-hidden /></>;
          const cls = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] hover:bg-fill";
          return <li key={it.label}>{it.href ? <Link href={it.href} className={cls}>{inner}</Link> : <button type="button" onClick={it.onClick} className={cls}>{inner}</button>}</li>;
        })}
      </ul>
    </div>
  );
}

/** Tarjeta con lo que sigue funcionando (100 «Mientras tanto», 097 «Ahora no se puede» con `tone="muted"`). */
export function EmptyChecks({ title, items, tone = "good" }: { title: string; items: string[]; tone?: "good" | "muted" }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-4 py-3.5">
      <p className="mb-2 text-sm font-semibold">{title}</p>
      <ul className="flex flex-col gap-1.5 text-sm">
        {items.map((t) => (
          <li key={t} className="flex items-start gap-2">
            {tone === "good" ? <Check className="mt-0.5 size-4 shrink-0 text-good" aria-hidden /> : <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted" aria-hidden />}
            <span className={tone === "muted" ? "text-muted" : undefined}>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
