import Link from "next/link";
import { cn } from "@/lib/utils";

/** Subnavegación de Marcas: el tablón (creadores), mis solicitudes y el lado de la marca. Una fila que no desborda la página. */
const TABS = [
  { key: "tablon", href: "/ofertas", label: "Ofertas" },
  { key: "solicitudes", href: "/ofertas/solicitudes", label: "Mis solicitudes" },
  { key: "marca", href: "/ofertas/marca", label: "Soy una marca" },
] as const;

export function MarketNav({ active, extra }: { active: (typeof TABS)[number]["key"] | null; extra?: { href: string; label: string } }) {
  return (
    <nav aria-label="Marcas" className="-mx-4 mb-5 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0">
      <div className="flex w-max gap-1 rounded-full border border-border bg-surface p-1">
        {[...TABS, ...(extra ? [{ key: "extra", ...extra }] : [])].map((t) => (
          <Link key={t.key} href={t.href} aria-current={active === t.key ? "page" : undefined}
            className={cn("inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-4 text-sm font-medium", active === t.key ? "bg-accent text-accent-foreground" : "text-muted hover:text-foreground")}>
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
